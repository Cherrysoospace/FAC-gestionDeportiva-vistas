'use client';

import { useMemo, useRef, useState } from 'react';
import { Button } from 'primereact/button';
import { Message } from 'primereact/message';
import { Tag } from 'primereact/tag';
import PageHeader from '@/components/ui/PageHeader';
import { useAuth } from '@/layout/context/authcontext';
import ProtectedRoute from '@/layout/ProtectedRoute';
import { CHAT_RECIPIENT_ENDPOINT, CHAT_SEND_ENDPOINT, CHAT_START_ENDPOINT, CHAT_VIEW_ENDPOINTS } from '@/lib/chat-constants';
import { ChatSocketStatus } from '@/lib/chat-socket';
import { filterConversations } from '@/lib/chat-state';
import ConversationList from './components/ConversationList';
import MessagePanel from './components/MessagePanel';
import StartConversationPanel from './components/StartConversationPanel';
import { RECIPIENT_OFFLINE_NOTICE, useChat } from './hooks/useChat';

// Estado del socket visible: en la sustentación se ve que el tiempo real es por WebSocket.
const SOCKET_STATUS: Record<ChatSocketStatus, { label: string; severity: 'success' | 'warning' | 'danger' | 'info'; icon: string }> = {
    connecting: { label: 'Conectando al chat…', severity: 'info', icon: 'pi pi-spin pi-spinner' },
    connected: { label: 'Tiempo real activo (WebSocket)', severity: 'success', icon: 'pi pi-bolt' },
    reconnecting: { label: 'Reconectando…', severity: 'warning', icon: 'pi pi-spin pi-sync' },
    unauthorized: { label: 'Sin acceso al tiempo real', severity: 'danger', icon: 'pi pi-lock' },
    error: { label: 'Sin conexión en tiempo real', severity: 'danger', icon: 'pi pi-exclamation-triangle' }
};

// Chat entre hinchas y jugadores (HU-GH-01). Mockup: "Chat de hinchas en SportManager".
export default function ChatPage() {
    return (
        <ProtectedRoute requiredEndpoints={CHAT_VIEW_ENDPOINTS}>
            <ChatContent />
        </ProtectedRoute>
    );
}

function ChatContent() {
    const { user, hasPermissionUrl } = useAuth();
    const myUserId = user?.id ?? null;
    const chat = useChat(myUserId);
    const [search, setSearch] = useState('');
    const [notice, setNotice] = useState<string | null>(null);
    const emailInput = useRef<HTMLInputElement>(null);

    const canPreview = hasPermissionUrl(CHAT_RECIPIENT_ENDPOINT.url, CHAT_RECIPIENT_ENDPOINT.method);
    const canStart = hasPermissionUrl(CHAT_START_ENDPOINT.url, CHAT_START_ENDPOINT.method);
    const canSend = hasPermissionUrl(CHAT_SEND_ENDPOINT.url, CHAT_SEND_ENDPOINT.method);

    const visible = useMemo(() => filterConversations(chat.conversations, search), [chat.conversations, search]);
    const status = SOCKET_STATUS[chat.socketStatus];

    if (myUserId === null) return null;

    const handleSend = async (content: string) => {
        if (!chat.active) return false;
        const result = await chat.sendMessage(chat.active.id, content);
        // Criterio 5: si el destinatario no está disponible se informa al usuario
        setNotice(result.ok ? (result.recipientOnline === false ? RECIPIENT_OFFLINE_NOTICE : null) : result.error ?? null);
        return result.ok;
    };

    const handleSelect = (conversationId: number) => {
        setNotice(null);
        void chat.selectConversation(conversationId);
    };

    const handleStart = async (email: string) => {
        const result = await chat.openWith(email);
        if (result.ok) setNotice(null);
        return result;
    };

    return (
        <>
            <PageHeader
                title="Chat de hinchas"
                subtitle="Conversa con hinchas y jugadores de la plataforma"
                breadcrumb={[{ label: 'Inicio', href: '/' }, { label: 'Mi perfil de aficionado', href: '/mi-aficionado' }, { label: 'Chat' }]}
                actions={<Tag icon={status.icon} value={status.label} severity={status.severity} className="align-self-start" />}
            />

            {chat.error && (
                <div className="flex flex-column sm:flex-row sm:align-items-center gap-3 mb-4">
                    <Message severity="error" text={chat.error} className="w-full" />
                    <Button label="Reintentar" icon="pi pi-refresh" outlined onClick={() => void chat.reload()} />
                </div>
            )}

            {(chat.socketStatus === 'error' || chat.socketStatus === 'reconnecting') && (
                <Message severity="warn" className="w-full mb-3 justify-content-start" text="Sin conexión en tiempo real: los mensajes se envían por HTTP y verás los nuevos al reconectar." />
            )}

            <div className="grid">
                <div className="col-12 lg:col-3" style={{ height: '70vh' }}>
                    <ConversationList conversations={visible} activeId={chat.active?.id ?? null} myUserId={myUserId} loading={chat.loading} search={search} onSearch={setSearch} onSelect={handleSelect} onNewChat={() => emailInput.current?.focus()} />
                </div>
                <div className="col-12 lg:col-6" style={{ height: '70vh' }}>
                    <MessagePanel
                        conversation={chat.active}
                        messages={chat.activeMessages}
                        myUserId={myUserId}
                        online={chat.active ? chat.presence[chat.active.participant.userId] === true : false}
                        loading={chat.loadingMessages}
                        canSend={canSend}
                        notice={notice}
                        onSend={handleSend}
                    />
                </div>
                <div className="col-12 lg:col-3" style={{ minHeight: '70vh' }}>
                    <StartConversationPanel ref={emailInput} canPreview={canPreview} canStart={canStart} onPreview={chat.findRecipient} onStart={handleStart} />
                </div>
            </div>
        </>
    );
}
