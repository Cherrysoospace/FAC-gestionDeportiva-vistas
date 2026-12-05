import { Avatar } from 'primereact/avatar';
import { Badge } from 'primereact/badge';
import { Button } from 'primereact/button';
import { Skeleton } from 'primereact/skeleton';
import EmptyState from '@/components/ui/EmptyState';
import SearchInput from '@/components/ui/SearchInput';
import { conversationTimeLabel } from '@/lib/chat-state';
import { getInitials } from '@/lib/format';
import { ChatConversation } from '@/types/sports';
import ParticipantTag from './ParticipantTag';

interface ConversationListProps {
    conversations: ChatConversation[];
    activeId: number | null;
    myUserId: number;
    loading: boolean;
    search: string;
    onSearch: (value: string) => void;
    onSelect: (conversationId: number) => void;
    onNewChat: () => void;
}

// Columna "Conversaciones" (criterio 11): buscador, "Nuevo chat" y la lista.
export default function ConversationList({ conversations, activeId, myUserId, loading, search, onSearch, onSelect, onNewChat }: ConversationListProps) {
    return (
        <div className="card h-full flex flex-column mb-0">
            <div className="flex align-items-center justify-content-between gap-2 mb-3">
                <h5 className="m-0">Conversaciones</h5>
                <Button label="Nuevo chat" icon="pi pi-plus" size="small" onClick={onNewChat} />
            </div>
            <SearchInput value={search} onChange={onSearch} ariaLabel="Buscar conversación" placeholder="Buscar conversación..." className="w-full mb-3" />

            <div className="flex-1 overflow-auto" style={{ minHeight: 0 }}>
                {loading && [1, 2, 3].map((key) => <Skeleton key={key} height="4rem" className="mb-2" />)}

                {!loading && conversations.length === 0 && (
                    <EmptyState icon="pi-comments" title={search ? 'Ninguna conversación coincide con la búsqueda.' : 'Aún no tienes conversaciones.'} description={search ? undefined : 'Inicia una con el correo de un hincha o jugador.'} />
                )}

                <ul className="list-none p-0 m-0" aria-label="Conversaciones">
                    {conversations.map((conversation) => {
                        const active = conversation.id === activeId;
                        const last = conversation.lastMessage;
                        const preview = last ? `${last.senderUserId === myUserId ? 'Tú: ' : ''}${last.content}` : 'Sin mensajes todavía';
                        return (
                            <li key={conversation.id} className="mb-1">
                                <button
                                    type="button"
                                    onClick={() => onSelect(conversation.id)}
                                    aria-current={active ? 'true' : undefined}
                                    className={`w-full flex align-items-center gap-3 p-2 border-round cursor-pointer text-left border-none ${active ? 'surface-hover border-left-3 border-primary' : 'surface-card hover:surface-hover'}`}
                                    style={{ font: 'inherit', color: 'inherit' }}
                                >
                                    <Avatar label={getInitials(conversation.participant.fullName)} shape="circle" size="large" />
                                    <div className="flex-1 overflow-hidden">
                                        <div className="flex align-items-center justify-content-between gap-2">
                                            <span className="flex align-items-center gap-2 overflow-hidden">
                                                <span className="font-semibold white-space-nowrap overflow-hidden text-overflow-ellipsis">{conversation.participant.fullName}</span>
                                                <ParticipantTag participant={conversation.participant} />
                                            </span>
                                            <small className="text-600 white-space-nowrap">{conversationTimeLabel(conversation.lastMessageAt ?? conversation.createdAt)}</small>
                                        </div>
                                        <div className="flex align-items-center justify-content-between gap-2 mt-1">
                                            <small className="text-700 white-space-nowrap overflow-hidden text-overflow-ellipsis">{preview}</small>
                                            {conversation.unreadCount > 0 && <Badge value={conversation.unreadCount} severity="success" aria-label={`${conversation.unreadCount} sin leer`} />}
                                        </div>
                                    </div>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </div>
    );
}
