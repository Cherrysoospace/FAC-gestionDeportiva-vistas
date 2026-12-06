import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import { Button } from 'primereact/button';
import { InputTextarea } from 'primereact/inputtextarea';
import { Message } from 'primereact/message';
import { Skeleton } from 'primereact/skeleton';
import EmptyState from '@/components/ui/EmptyState';
import { CHAT_MAX_MESSAGE_LENGTH } from '@/lib/chat-constants';
import { validateChatMessage } from '@/lib/chat-form';
import { groupMessagesByDay, messageTime } from '@/lib/chat-state';
import { ChatConversation, ChatMessage } from '@/types/sports';
import ParticipantAvatar from './ParticipantAvatar';
import ParticipantTag from './ParticipantTag';

interface MessagePanelProps {
    conversation: ChatConversation | null;
    messages: ChatMessage[];
    myUserId: number;
    online: boolean;
    loading: boolean;
    canSend: boolean;
    notice: string | null;
    onSend: (content: string) => Promise<boolean>;
}

// Panel de mensajes (criterios 8, 9 y 10): encabezado con "En línea", separadores por día y ✓ / ✓✓.
export default function MessagePanel({ conversation, messages, myUserId, online, loading, canSend, notice, onSend }: MessagePanelProps) {
    const [draft, setDraft] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [sending, setSending] = useState(false);
    const bottom = useRef<HTMLDivElement>(null);
    const conversationId = conversation?.id;

    useEffect(() => {
        setDraft('');
        setError(null);
    }, [conversationId]);

    useEffect(() => {
        bottom.current?.scrollIntoView({ block: 'end' });
    }, [messages.length, conversationId]);

    if (!conversation) {
        return (
            <div className="card h-full flex align-items-center justify-content-center mb-0">
                <EmptyState icon="pi-comments" title="Elige una conversación" description="O inicia una nueva con el correo de un hincha o jugador." />
            </div>
        );
    }

    const submit = async (event?: FormEvent) => {
        event?.preventDefault();
        const invalid = validateChatMessage(draft);
        if (invalid) {
            setError(invalid);
            return;
        }
        setSending(true);
        const ok = await onSend(draft.trim());
        setSending(false);
        if (ok) {
            setDraft('');
            setError(null);
        }
    };

    // Enter envía; Shift+Enter hace salto de línea
    const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            void submit();
        }
    };

    const { participant } = conversation;

    return (
        <div className="card h-full flex flex-column mb-0">
            <div className="flex align-items-center gap-3 pb-3 border-bottom-1 surface-border">
                <ParticipantAvatar fullName={participant.fullName} photoUrl={participant.photoUrl} size="large" />
                <div className="flex flex-column gap-1">
                    <span className="flex align-items-center gap-2">
                        <span className="font-semibold text-lg">{participant.fullName}</span>
                        <ParticipantTag participant={participant} />
                    </span>
                    <small className="flex align-items-center gap-2 text-600" aria-live="polite">
                        <i className={`pi pi-circle-fill text-xs ${online ? 'text-green-500' : 'text-400'}`} aria-hidden="true" />
                        {online ? 'En línea' : 'Desconectado'}
                        {participant.email && <span className="text-500">· {participant.email}</span>}
                    </small>
                </div>
            </div>

            <div className="flex-1 overflow-auto py-3" style={{ minHeight: 0 }} aria-live="polite" aria-label="Mensajes">
                {loading && [1, 2, 3].map((key) => <Skeleton key={key} height="2.5rem" width={key % 2 ? '60%' : '45%'} className={`mb-3 ${key % 2 ? '' : 'ml-auto'}`} />)}

                {!loading && messages.length === 0 && <EmptyState icon="pi-send" title="Todavía no hay mensajes" description="Escribe el primero." />}

                {groupMessagesByDay(messages).map((group) => (
                    <div key={group.label}>
                        <div className="flex align-items-center gap-3 my-3 text-600" role="separator">
                            <div className="flex-1 border-top-1 surface-border" />
                            <small>{group.label}</small>
                            <div className="flex-1 border-top-1 surface-border" />
                        </div>
                        {group.messages.map((message) => {
                            const mine = message.senderUserId === myUserId;
                            return (
                                <div key={message.id} className={`flex align-items-end gap-2 mb-2 ${mine ? 'justify-content-end' : ''}`}>
                                    {!mine && <ParticipantAvatar fullName={participant.fullName} photoUrl={participant.photoUrl} />}
                                    <div
                                        className={`px-3 py-2 border-round-xl ${mine ? 'bg-primary' : 'surface-200 text-900'}`}
                                        style={{ maxWidth: '75%', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
                                        title={new Date(message.sentAt).toLocaleString('es-CO')}
                                    >
                                        {message.content}
                                    </div>
                                    <small className="text-600 white-space-nowrap">
                                        {messageTime(message.sentAt)}
                                        {mine && (
                                            <span
                                                className={`ml-1 font-bold ${message.readAt ? 'text-green-500' : 'text-500'}`}
                                                aria-label={message.readAt ? 'Leído' : 'Enviado'}
                                                title={message.readAt ? `Leído ${new Date(message.readAt).toLocaleString('es-CO')}` : 'Enviado'}
                                            >
                                                {message.readAt ? '✓✓' : '✓'}
                                            </span>
                                        )}
                                    </small>
                                </div>
                            );
                        })}
                    </div>
                ))}
                <div ref={bottom} />
            </div>

            {notice && <Message severity="warn" text={notice} className="w-full mb-2 justify-content-start" />}
            {error && <Message severity="error" text={error} className="w-full mb-2 justify-content-start" />}

            {canSend && (
                <form onSubmit={submit} className="flex align-items-end gap-2 pt-2 border-top-1 surface-border">
                    <InputTextarea
                        value={draft}
                        onChange={(event) => {
                            setDraft(event.target.value);
                            if (error) setError(null);
                        }}
                        onKeyDown={handleKeyDown}
                        placeholder="Escribe un mensaje..."
                        aria-label="Escribe un mensaje"
                        rows={1}
                        autoResize
                        maxLength={CHAT_MAX_MESSAGE_LENGTH}
                        className="flex-1"
                        disabled={sending}
                    />
                    <Button type="submit" label="Enviar" icon="pi pi-send" loading={sending} disabled={!draft.trim()} />
                </form>
            )}
        </div>
    );
}
