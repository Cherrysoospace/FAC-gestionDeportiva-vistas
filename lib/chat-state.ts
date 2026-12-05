import { ChatConversation, ChatMessage, ChatParticipantType } from '@/types/sports';

/**
 * Estado del chat (HU-GH-01) y cómo cambia con cada evento REST o de socket.
 * Funciones puras: el hook solo las aplica y los componentes solo pintan.
 */
export interface ChatState {
    conversations: ChatConversation[];
    // Mensajes cargados por conversación (de más antiguo a más reciente)
    messages: Record<number, ChatMessage[]>;
    presence: Record<number, boolean>;
    activeId: number | null;
}

export type ChatAction =
    | { type: 'conversationsLoaded'; conversations: ChatConversation[] }
    | { type: 'conversationOpened'; conversation: ChatConversation }
    | { type: 'selected'; conversationId: number }
    | { type: 'historyLoaded'; conversationId: number; messages: ChatMessage[] }
    | { type: 'messageReceived'; message: ChatMessage; myUserId: number }
    | { type: 'messagesRead'; conversationId: number; readerUserId: number; readAt: string; myUserId: number }
    | { type: 'presenceChanged'; userId: number; online: boolean }
    | { type: 'presenceLoaded'; entries: { userId: number; online: boolean }[] };

export const INITIAL_CHAT_STATE: ChatState = { conversations: [], messages: {}, presence: {}, activeId: null };

const activityOf = (conversation: ChatConversation) => conversation.lastMessageAt ?? conversation.createdAt;

/** La conversación con actividad más reciente primero (las que reciben mensaje suben). */
export function sortConversations(conversations: ChatConversation[]): ChatConversation[] {
    return [...conversations].sort((a, b) => activityOf(b).localeCompare(activityOf(a)) || b.id - a.id);
}

function upsert(conversations: ChatConversation[], conversation: ChatConversation): ChatConversation[] {
    const rest = conversations.filter((item) => item.id !== conversation.id);
    return sortConversations([...rest, conversation]);
}

function appendMessage(list: ChatMessage[] | undefined, message: ChatMessage): ChatMessage[] | undefined {
    if (!list) return undefined;
    if (list.some((item) => item.id === message.id)) return list;
    return [...list, message];
}

export function chatReducer(state: ChatState, action: ChatAction): ChatState {
    switch (action.type) {
        case 'conversationsLoaded': {
            // La abierta conserva su contador en 0: ya se está leyendo
            const conversations = action.conversations.map((item) => (item.id === state.activeId ? { ...item, unreadCount: 0 } : item));
            return { ...state, conversations: sortConversations(conversations) };
        }
        case 'conversationOpened':
            return {
                ...state,
                conversations: upsert(state.conversations, { ...action.conversation, unreadCount: 0 }),
                activeId: action.conversation.id
            };
        case 'selected':
            return {
                ...state,
                activeId: action.conversationId,
                conversations: state.conversations.map((item) => (item.id === action.conversationId ? { ...item, unreadCount: 0 } : item))
            };
        case 'historyLoaded':
            return { ...state, messages: { ...state.messages, [action.conversationId]: action.messages } };
        case 'messageReceived': {
            const { message, myUserId } = action;
            const conversation = state.conversations.find((item) => item.id === message.conversationId);
            if (!conversation) return state; // el hook recarga la lista
            const incoming = message.senderUserId !== myUserId;
            const isOpen = state.activeId === message.conversationId;
            const updated: ChatConversation = {
                ...conversation,
                lastMessage: message,
                lastMessageAt: message.sentAt,
                unreadCount: incoming && !isOpen ? conversation.unreadCount + 1 : conversation.unreadCount
            };
            const list = appendMessage(state.messages[message.conversationId], message);
            return {
                ...state,
                conversations: upsert(state.conversations, updated),
                messages: list ? { ...state.messages, [message.conversationId]: list } : state.messages
            };
        }
        case 'messagesRead': {
            const { conversationId, readerUserId, readAt, myUserId } = action;
            // Si lee el otro: ✓✓ en mis mensajes. Si leí yo (otra pestaña): mis no leídos a 0.
            const readsMine = readerUserId !== myUserId;
            const markRead = (message: ChatMessage) => {
                const isMine = message.senderUserId === myUserId;
                return message.readAt === null && isMine === readsMine ? { ...message, readAt } : message;
            };
            const list = state.messages[conversationId];
            return {
                ...state,
                messages: list ? { ...state.messages, [conversationId]: list.map(markRead) } : state.messages,
                conversations: state.conversations.map((item) => {
                    if (item.id !== conversationId) return item;
                    return {
                        ...item,
                        unreadCount: readsMine ? item.unreadCount : 0,
                        lastMessage: item.lastMessage ? markRead(item.lastMessage) : null
                    };
                })
            };
        }
        case 'presenceChanged':
            return { ...state, presence: { ...state.presence, [action.userId]: action.online } };
        case 'presenceLoaded':
            return { ...state, presence: { ...state.presence, ...Object.fromEntries(action.entries.map((entry) => [entry.userId, entry.online])) } };
        default:
            return state;
    }
}

function normalize(text: string): string {
    return text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toLowerCase();
}

/** Buscador de conversaciones por nombre o correo del otro participante. */
export function filterConversations(conversations: ChatConversation[], search: string): ChatConversation[] {
    const term = normalize(search);
    if (!term) return conversations;
    return conversations.filter(({ participant }) => normalize(participant.fullName).includes(term) || normalize(participant.email ?? '').includes(term));
}

// ---- Etiquetas de fecha y hora ----

const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

const yesterdayOf = (now: Date) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);

/** Hora del mensaje (HH:mm, 24 h). */
export function messageTime(iso: string): string {
    const date = new Date(iso);
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** Hora de la lista: la hora si es de hoy, "Ayer" o la fecha. */
export function conversationTimeLabel(iso: string | null, now: Date = new Date()): string {
    if (!iso) return '';
    const date = new Date(iso);
    if (sameDay(date, now)) return messageTime(iso);
    if (sameDay(date, yesterdayOf(now))) return 'Ayer';
    return date.toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** Separador por día del panel de mensajes: "Hoy", "Ayer" o la fecha. */
export function dayLabel(iso: string, now: Date = new Date()): string {
    const date = new Date(iso);
    if (sameDay(date, now)) return 'Hoy';
    if (sameDay(date, yesterdayOf(now))) return 'Ayer';
    return date.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export interface MessageDayGroup {
    label: string;
    messages: ChatMessage[];
}

/** Agrupa los mensajes por día para pintar los separadores. */
export function groupMessagesByDay(messages: ChatMessage[], now: Date = new Date()): MessageDayGroup[] {
    const groups: MessageDayGroup[] = [];
    for (const message of messages) {
        const label = dayLabel(message.sentAt, now);
        const last = groups[groups.length - 1];
        if (last && last.label === label) last.messages.push(message);
        else groups.push({ label, messages: [message] });
    }
    return groups;
}

/** Color de la etiqueta del tipo de participante. */
export function participantTagSeverity(type: ChatParticipantType | null): 'info' | 'success' | 'warning' | undefined {
    if (type === 'PLAYER') return 'info';
    if (type === 'FAN') return 'success';
    if (type === 'FAN_AND_PLAYER') return 'warning';
    return undefined;
}
