import { describe, expect, it } from 'vitest';
import { ChatConversation, ChatMessage } from '@/types/sports';
import { chatReducer, ChatState, conversationTimeLabel, dayLabel, filterConversations, groupMessagesByDay, INITIAL_CHAT_STATE, messageTime } from './chat-state';

const ME = 10;

const message = (id: number, conversationId: number, senderUserId: number, sentAt: string, readAt: string | null = null): ChatMessage => ({
    id,
    conversationId,
    senderUserId,
    content: `m${id}`,
    sentAt,
    readAt
});

const conversation = (id: number, otherUserId: number, lastMessageAt: string | null, unreadCount = 0, fullName = `Usuario ${otherUserId}`): ChatConversation => ({
    id,
    participant: { userId: otherUserId, fullName, email: `u${otherUserId}@x.com`, type: 'FAN', typeLabel: 'Hincha', photoUrl: null },
    lastMessage: null,
    unreadCount,
    lastMessageAt,
    createdAt: '2026-12-01T10:00:00.000Z'
});

const loaded = (): ChatState =>
    chatReducer(INITIAL_CHAT_STATE, {
        type: 'conversationsLoaded',
        conversations: [conversation(1, 20, '2026-12-05T10:00:00.000Z'), conversation(2, 30, '2026-12-05T12:00:00.000Z', 2)]
    });

describe('chatReducer', () => {
    it('ordena por último mensaje', () => {
        expect(loaded().conversations.map((c) => c.id)).toEqual([2, 1]);
    });

    it('un mensaje recibido sube la conversación y cuenta como no leído', () => {
        const state = chatReducer(loaded(), { type: 'messageReceived', message: message(9, 1, 20, '2026-12-05T13:00:00.000Z'), myUserId: ME });
        expect(state.conversations[0]).toMatchObject({ id: 1, unreadCount: 1, lastMessageAt: '2026-12-05T13:00:00.000Z' });
        expect(state.conversations[0].lastMessage?.id).toBe(9);
    });

    it('en la conversación abierta no suma no leídos y agrega el mensaje una sola vez', () => {
        let state = chatReducer(loaded(), { type: 'selected', conversationId: 1 });
        state = chatReducer(state, { type: 'historyLoaded', conversationId: 1, messages: [] });
        const incoming = message(9, 1, 20, '2026-12-05T13:00:00.000Z');
        state = chatReducer(state, { type: 'messageReceived', message: incoming, myUserId: ME });
        state = chatReducer(state, { type: 'messageReceived', message: incoming, myUserId: ME });
        expect(state.messages[1]).toHaveLength(1);
        expect(state.conversations.find((c) => c.id === 1)?.unreadCount).toBe(0);
    });

    it('mis propios mensajes no cuentan como no leídos', () => {
        const state = chatReducer(loaded(), { type: 'messageReceived', message: message(9, 1, ME, '2026-12-05T13:00:00.000Z'), myUserId: ME });
        expect(state.conversations[0].unreadCount).toBe(0);
    });

    it('mensaje de una conversación desconocida no cambia el estado', () => {
        const before = loaded();
        expect(chatReducer(before, { type: 'messageReceived', message: message(9, 99, 20, '2026-12-05T13:00:00.000Z'), myUserId: ME })).toBe(before);
    });

    it('seleccionar pone el contador en 0', () => {
        const state = chatReducer(loaded(), { type: 'selected', conversationId: 2 });
        expect(state.activeId).toBe(2);
        expect(state.conversations.find((c) => c.id === 2)?.unreadCount).toBe(0);
    });

    it('messages_read del otro marca ✓✓ en mis mensajes', () => {
        let state = chatReducer(loaded(), {
            type: 'historyLoaded',
            conversationId: 1,
            messages: [message(1, 1, ME, '2026-12-05T09:00:00.000Z'), message(2, 1, 20, '2026-12-05T09:01:00.000Z')]
        });
        state = chatReducer(state, { type: 'messagesRead', conversationId: 1, readerUserId: 20, readAt: 'R', myUserId: ME });
        expect(state.messages[1].map((m) => m.readAt)).toEqual(['R', null]);
    });

    it('messages_read propio (otra pestaña) deja los no leídos en 0', () => {
        const state = chatReducer(loaded(), { type: 'messagesRead', conversationId: 2, readerUserId: ME, readAt: 'R', myUserId: ME });
        expect(state.conversations.find((c) => c.id === 2)?.unreadCount).toBe(0);
    });

    it('conversación abierta o iniciada queda activa y arriba', () => {
        const state = chatReducer(loaded(), { type: 'conversationOpened', conversation: conversation(3, 40, '2026-12-05T14:00:00.000Z', 5) });
        expect(state.activeId).toBe(3);
        expect(state.conversations[0]).toMatchObject({ id: 3, unreadCount: 0 });
    });

    it('conserva la foto de perfil del participante al abrir la conversación', () => {
        const withPhoto = { ...conversation(4, 50, null), participant: { ...conversation(4, 50, null).participant, photoUrl: '/api/profile/photos/cincuenta.png' } };
        const state = chatReducer(loaded(), { type: 'conversationOpened', conversation: withPhoto });
        expect(state.conversations.find((c) => c.id === 4)?.participant.photoUrl).toBe('/api/profile/photos/cincuenta.png');
    });

    it('presencia en vivo y estado inicial', () => {
        let state = chatReducer(INITIAL_CHAT_STATE, { type: 'presenceLoaded', entries: [{ userId: 20, online: true }] });
        state = chatReducer(state, { type: 'presenceChanged', userId: 20, online: false });
        expect(state.presence[20]).toBe(false);
    });
});

describe('filterConversations', () => {
    it('busca por nombre sin tildes o por correo', () => {
        const list = [conversation(1, 20, null, 0, 'Andrés Pérez'), conversation(2, 30, null, 0, 'Sofía Mendoza')];
        expect(filterConversations(list, 'perez').map((c) => c.id)).toEqual([1]);
        expect(filterConversations(list, 'u30@').map((c) => c.id)).toEqual([2]);
        expect(filterConversations(list, ' ')).toHaveLength(2);
    });
});

describe('etiquetas de fecha', () => {
    const now = new Date(2026, 11, 5, 15, 0);

    it('hora de hoy, Ayer o fecha en la lista', () => {
        expect(conversationTimeLabel(new Date(2026, 11, 5, 9, 5).toISOString(), now)).toBe('09:05');
        expect(conversationTimeLabel(new Date(2026, 11, 4, 22, 0).toISOString(), now)).toBe('Ayer');
        expect(conversationTimeLabel(new Date(2026, 11, 1, 8, 0).toISOString(), now)).toMatch(/01\/12\/2026/);
        expect(conversationTimeLabel(null, now)).toBe('');
    });

    it('separadores Hoy y Ayer, agrupados por día', () => {
        const today = message(2, 1, ME, new Date(2026, 11, 5, 11, 18).toISOString());
        const yesterday = message(1, 1, 20, new Date(2026, 11, 4, 20, 0).toISOString());
        expect(dayLabel(today.sentAt, now)).toBe('Hoy');
        const groups = groupMessagesByDay([yesterday, today], now);
        expect(groups.map((g) => g.label)).toEqual(['Ayer', 'Hoy']);
        expect(messageTime(today.sentAt)).toBe('11:18');
    });
});
