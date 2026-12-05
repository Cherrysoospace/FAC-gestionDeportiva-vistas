import { io as defaultIo } from 'socket.io-client';
import { SportsSocketConnectOptions, sportsSocketOptions, sportsSocketOrigin } from './sports-socket';
import { ChatMessage, ReadReceipt } from '@/types/sports';

export type ChatSocketStatus = 'connecting' | 'connected' | 'reconnecting' | 'unauthorized' | 'error';

export const CHAT_NAMESPACE = '/chat';

export interface MessagesReadEvent {
    conversationId: number;
    readerUserId: number;
    readAt: string;
}

export interface PresenceEvent {
    userId: number;
    online: boolean;
}

export type ChatAck<T> = { ok: true; data?: T; recipientOnline?: boolean } | { ok: false; message: string };

// Eventos que escucha la vista con la firma de su listener.
export interface ChatSocketEvents {
    connect: () => void;
    disconnect: () => void;
    connect_error: (error: Error) => void;
    message_received: (message: ChatMessage) => void;
    messages_read: (event: MessagesReadEvent) => void;
    presence_changed: (event: PresenceEvent) => void;
    auth_error: (error: { message: string }) => void;
}

// Subconjunto del Socket de socket.io-client que se usa aquí (facilita las pruebas).
export interface ChatSocketLike {
    connected?: boolean;
    on<E extends keyof ChatSocketEvents>(event: E, listener: ChatSocketEvents[E]): unknown;
    off<E extends keyof ChatSocketEvents>(event: E, listener: ChatSocketEvents[E]): unknown;
    emit(event: string, payload: unknown, ack: (ack: ChatAck<unknown>) => void): unknown;
    disconnect(): unknown;
    io?: {
        on(event: 'reconnect_attempt', listener: () => void): unknown;
        off(event: 'reconnect_attempt', listener: () => void): unknown;
    };
}

export type ChatSocketFactory = (url: string, options: SportsSocketConnectOptions) => ChatSocketLike;

export interface ChatSocketOptions {
    getToken: () => string | null;
    onStatus: (status: ChatSocketStatus) => void;
    onMessage: (message: ChatMessage) => void;
    onMessagesRead: (event: MessagesReadEvent) => void;
    onPresence: (event: PresenceEvent) => void;
}

export interface SendResult {
    message: ChatMessage;
    recipientOnline: boolean;
}

/** Operaciones del chat por socket. Las promesas fallan con el mensaje del backend. */
export interface ChatSocketHandle {
    isConnected: () => boolean;
    sendMessage: (conversationId: number, content: string) => Promise<SendResult>;
    markRead: (conversationId: number) => Promise<ReadReceipt | undefined>;
    getPresence: (userIds: number[]) => Promise<PresenceEvent[]>;
    close: () => void;
}

const ACK_TIMEOUT_MS = 8000;

/**
 * Conecta con el namespace /chat de ms-sports (HU-GH-01). Mismo diseño que la
 * pizarra (`board-socket.ts`): fábrica inyectable y token vigente en cada
 * reconexión. El servidor une el socket a la sala del usuario, así que no hay
 * que unirse a nada al conectar.
 */
export function connectChatSocket(options: ChatSocketOptions, factory: ChatSocketFactory = defaultIo as unknown as ChatSocketFactory): ChatSocketHandle {
    const { getToken, onStatus, onMessage, onMessagesRead, onPresence } = options;
    let connected = false;
    let unauthorized = false;

    if (!getToken()) {
        onStatus('unauthorized');
        return closedHandle();
    }

    const socket = factory(`${sportsSocketOrigin()}${CHAT_NAMESPACE}`, sportsSocketOptions(getToken));
    onStatus('connecting');

    const handleConnect = () => {
        connected = true;
        onStatus('connected');
    };
    const handleAuthError = () => {
        unauthorized = true;
        connected = false;
        onStatus('unauthorized');
    };
    const handleDisconnect = () => {
        connected = false;
        if (!unauthorized) onStatus('reconnecting');
    };
    const handleConnectError = () => {
        connected = false;
        if (!unauthorized) onStatus('error');
    };
    const handleReconnectAttempt = () => {
        if (!unauthorized) onStatus('reconnecting');
    };

    socket.on('connect', handleConnect);
    socket.on('message_received', onMessage);
    socket.on('messages_read', onMessagesRead);
    socket.on('presence_changed', onPresence);
    socket.on('auth_error', handleAuthError);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.io?.on('reconnect_attempt', handleReconnectAttempt);

    const request = <T>(event: string, payload: unknown): Promise<ChatAck<T>> =>
        new Promise((resolve, reject) => {
            if (!connected) {
                reject(new Error('Sin conexión en tiempo real con el chat'));
                return;
            }
            const timer = setTimeout(() => reject(new Error('El servidor del chat no respondió a tiempo')), ACK_TIMEOUT_MS);
            socket.emit(event, payload, (ack) => {
                clearTimeout(timer);
                resolve(ack as ChatAck<T>);
            });
        });

    const dataOrThrow = <T>(ack: ChatAck<T>): T | undefined => {
        if (!ack.ok) throw new Error(ack.message);
        return ack.data;
    };

    return {
        isConnected: () => connected,
        sendMessage: async (conversationId, content) => {
            const ack = await request<ChatMessage>('send_message', { conversationId, content });
            const message = dataOrThrow(ack) as ChatMessage;
            return { message, recipientOnline: ack.ok ? ack.recipientOnline !== false : false };
        },
        markRead: async (conversationId) => dataOrThrow(await request<ReadReceipt>('mark_read', { conversationId })),
        getPresence: async (userIds) => dataOrThrow(await request<PresenceEvent[]>('get_presence', { userIds })) ?? [],
        close: () => {
            connected = false;
            socket.off('connect', handleConnect);
            socket.off('message_received', onMessage);
            socket.off('messages_read', onMessagesRead);
            socket.off('presence_changed', onPresence);
            socket.off('auth_error', handleAuthError);
            socket.off('disconnect', handleDisconnect);
            socket.off('connect_error', handleConnectError);
            socket.io?.off('reconnect_attempt', handleReconnectAttempt);
            socket.disconnect();
        }
    };
}

function closedHandle(): ChatSocketHandle {
    const offline = () => Promise.reject(new Error('Sin conexión en tiempo real con el chat'));
    return { isConnected: () => false, sendMessage: offline, markRead: offline, getPresence: offline, close: () => undefined };
}
