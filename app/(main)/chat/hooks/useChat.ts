'use client';

import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { ApiRequestError } from '@/lib/api';
import { describeError } from '@/lib/api-errors';
import { listMessages, listMyConversations, markConversationReadHttp, previewRecipient, sendMessageHttp, startConversation } from '@/lib/chat-api';
import { ChatSocketHandle, ChatSocketStatus, connectChatSocket } from '@/lib/chat-socket';
import { chatReducer, INITIAL_CHAT_STATE } from '@/lib/chat-state';
import { getStoredSession } from '@/lib/session';
import { ChatMessage, RecipientPreview } from '@/types/sports';

export interface SendOutcome {
    ok: boolean;
    error?: string;
    recipientOnline?: boolean;
}

export const RECIPIENT_OFFLINE_NOTICE = 'El destinatario no está conectado; verá el mensaje cuando ingrese.';

// Errores del socket (ack con el mensaje del backend) o de la API REST.
function errorText(cause: unknown): string {
    if (cause instanceof ApiRequestError) return describeError(cause);
    if (cause instanceof Error && cause.message) return cause.message;
    return describeError(cause);
}

/**
 * Chat entre usuarios (HU-GH-01). Carga inicial por REST y tiempo real por el
 * socket /chat: mensajes, "En línea" y ✓✓ llegan sin recargar. Si el socket no
 * está conectado, enviar y marcar como leídos usan el respaldo HTTP. Los
 * cambios de estado son las funciones puras de `lib/chat-state.ts`.
 */
export function useChat(myUserId: number | null) {
    const [state, dispatch] = useReducer(chatReducer, INITIAL_CHAT_STATE);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [loadingMessages, setLoadingMessages] = useState(false);
    const [socketStatus, setSocketStatus] = useState<ChatSocketStatus>('connecting');
    const socket = useRef<ChatSocketHandle | null>(null);
    const stateRef = useRef(state);
    stateRef.current = state;

    const loadConversations = useCallback(async () => {
        try {
            const conversations = await listMyConversations();
            dispatch({ type: 'conversationsLoaded', conversations });
            setError(null);
            return conversations;
        } catch (cause) {
            setError(describeError(cause));
            return [];
        } finally {
            setLoading(false);
        }
    }, []);

    const markRead = useCallback(async (conversationId: number) => {
        try {
            if (socket.current?.isConnected()) await socket.current.markRead(conversationId);
            else await markConversationReadHttp(conversationId);
        } catch {
            // No bloquea la lectura: el contador se corrige en la siguiente carga
        }
    }, []);

    const refreshPresence = useCallback(async (userIds: number[]) => {
        if (!socket.current?.isConnected() || userIds.length === 0) return;
        try {
            dispatch({ type: 'presenceLoaded', entries: await socket.current.getPresence(userIds) });
        } catch {
            // Sin presencia inicial se muestra "Desconectado" hasta el próximo evento
        }
    }, []);

    // Conexión al socket mientras la vista está abierta
    useEffect(() => {
        if (myUserId === null) return;
        void loadConversations();
        const handle = connectChatSocket({
            getToken: () => getStoredSession()?.token ?? null,
            onStatus: (status) => {
                setSocketStatus(status);
                if (status === 'connected') {
                    // Al conectar o reconectar: lo que llegó sin socket y el "En línea" inicial
                    void loadConversations().then((conversations) => refreshPresence(conversations.map((item) => item.participant.userId)));
                }
            },
            onMessage: (message: ChatMessage) => {
                const known = stateRef.current.conversations.some((item) => item.id === message.conversationId);
                dispatch({ type: 'messageReceived', message, myUserId });
                if (!known) {
                    // Conversación nueva iniciada por el otro usuario
                    void loadConversations().then((conversations) => {
                        const created = conversations.find((item) => item.id === message.conversationId);
                        if (created) void refreshPresence([created.participant.userId]);
                    });
                    return;
                }
                if (message.senderUserId !== myUserId && stateRef.current.activeId === message.conversationId) {
                    void markRead(message.conversationId);
                }
            },
            onMessagesRead: (event) => dispatch({ type: 'messagesRead', ...event, myUserId }),
            onPresence: (event) => dispatch({ type: 'presenceChanged', ...event })
        });
        socket.current = handle;
        return () => {
            handle.close();
            socket.current = null;
        };
    }, [myUserId, loadConversations, markRead, refreshPresence]);

    const selectConversation = useCallback(
        async (conversationId: number) => {
            dispatch({ type: 'selected', conversationId });
            void markRead(conversationId);
            if (stateRef.current.messages[conversationId]) return;
            setLoadingMessages(true);
            try {
                dispatch({ type: 'historyLoaded', conversationId, messages: await listMessages(conversationId) });
            } catch (cause) {
                setError(describeError(cause));
            } finally {
                setLoadingMessages(false);
            }
        },
        [markRead]
    );

    const sendMessage = useCallback(
        async (conversationId: number, content: string): Promise<SendOutcome> => {
            try {
                const result = socket.current?.isConnected() ? await socket.current.sendMessage(conversationId, content) : await sendMessageHttp(conversationId, content);
                // Por socket el mensaje también llega con message_received; el reductor no lo repite
                if (myUserId !== null) dispatch({ type: 'messageReceived', message: result.message, myUserId });
                return { ok: true, recipientOnline: result.recipientOnline };
            } catch (cause) {
                return { ok: false, error: errorText(cause) };
            }
        },
        [myUserId]
    );

    const findRecipient = useCallback(async (email: string): Promise<{ recipient?: RecipientPreview; error?: string }> => {
        try {
            return { recipient: await previewRecipient(email) };
        } catch (cause) {
            return { error: describeError(cause) };
        }
    }, []);

    const openWith = useCallback(
        async (email: string): Promise<{ ok: boolean; created?: boolean; error?: string }> => {
            try {
                const conversation = await startConversation(email);
                dispatch({ type: 'conversationOpened', conversation });
                void refreshPresence([conversation.participant.userId]);
                void markRead(conversation.id);
                if (!stateRef.current.messages[conversation.id]) {
                    dispatch({ type: 'historyLoaded', conversationId: conversation.id, messages: await listMessages(conversation.id) });
                }
                return { ok: true, created: conversation.created };
            } catch (cause) {
                return { ok: false, error: describeError(cause) };
            }
        },
        [markRead, refreshPresence]
    );

    const active = state.conversations.find((item) => item.id === state.activeId) ?? null;

    return {
        conversations: state.conversations,
        active,
        activeMessages: state.activeId !== null ? state.messages[state.activeId] ?? [] : [],
        presence: state.presence,
        loading,
        loadingMessages,
        error,
        socketStatus,
        reload: loadConversations,
        selectConversation,
        sendMessage,
        findRecipient,
        openWith
    };
}
