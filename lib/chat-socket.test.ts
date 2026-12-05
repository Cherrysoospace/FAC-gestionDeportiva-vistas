import { EventEmitter } from 'events';
import { describe, expect, it, vi } from 'vitest';
import { ChatSocketLike, ChatSocketStatus, connectChatSocket } from './chat-socket';
import { SportsSocketConnectOptions, sportsSocketOrigin } from './sports-socket';

type Ack = (ack: unknown) => void;

class FakeSocket extends EventEmitter {
    sent: Array<{ event: string; payload: unknown; ack: Ack }> = [];
    disconnected = false;
    emit(event: string, ...args: unknown[]): boolean {
        if (['send_message', 'mark_read', 'get_presence'].includes(event)) {
            this.sent.push({ event, payload: args[0], ack: args[1] as Ack });
            return true;
        }
        return super.emit(event, ...args);
    }
    off(event: string, listener: (...args: never[]) => void) {
        return this.removeListener(event, listener as (...args: unknown[]) => void);
    }
    disconnect() {
        this.disconnected = true;
        return this;
    }
}

function setup() {
    const socket = new FakeSocket();
    const statuses: ChatSocketStatus[] = [];
    const onMessage = vi.fn();
    const onMessagesRead = vi.fn();
    const onPresence = vi.fn();
    let token: string | null = 'tk';
    const factory = vi.fn((_url: string, _options: SportsSocketConnectOptions) => socket as unknown as ChatSocketLike);
    const handle = connectChatSocket({ getToken: () => token, onStatus: (s) => statuses.push(s), onMessage, onMessagesRead, onPresence }, factory);
    return { socket, statuses, onMessage, onMessagesRead, onPresence, factory, handle, setToken: (next: string | null) => (token = next) };
}

describe('connectChatSocket', () => {
    it('usa el namespace /chat, el token vigente y websocket', () => {
        const { factory, setToken } = setup();
        const [url, options] = factory.mock.calls[0];
        expect(url).toBe(`${sportsSocketOrigin()}/chat`);
        expect(options.transports).toEqual(['websocket']);
        setToken('nuevo');
        const cb = vi.fn();
        options.auth(cb);
        expect(cb).toHaveBeenCalledWith({ token: 'nuevo' });
    });

    it('sin token queda unauthorized y no conecta', async () => {
        const factory = vi.fn();
        const statuses: ChatSocketStatus[] = [];
        const handle = connectChatSocket({ getToken: () => null, onStatus: (s) => statuses.push(s), onMessage: vi.fn(), onMessagesRead: vi.fn(), onPresence: vi.fn() }, factory);
        expect(statuses).toEqual(['unauthorized']);
        expect(factory).not.toHaveBeenCalled();
        await expect(handle.sendMessage(1, 'x')).rejects.toThrow('Sin conexión');
    });

    it('estados: connecting → connected → reconnecting', () => {
        const { socket, statuses, handle } = setup();
        socket.emit('connect');
        expect(handle.isConnected()).toBe(true);
        socket.emit('disconnect');
        expect(statuses).toEqual(['connecting', 'connected', 'reconnecting']);
        expect(handle.isConnected()).toBe(false);
    });

    it('auth_error deja unauthorized aunque luego se desconecte', () => {
        const { socket, statuses } = setup();
        socket.emit('auth_error', { message: 'x' });
        socket.emit('disconnect');
        expect(statuses[statuses.length - 1]).toBe('unauthorized');
    });

    it('entrega message_received, messages_read y presence_changed', () => {
        const { socket, onMessage, onMessagesRead, onPresence } = setup();
        socket.emit('message_received', { id: 1 });
        socket.emit('messages_read', { conversationId: 4 });
        socket.emit('presence_changed', { userId: 2, online: true });
        expect(onMessage).toHaveBeenCalledWith({ id: 1 });
        expect(onMessagesRead).toHaveBeenCalledWith({ conversationId: 4 });
        expect(onPresence).toHaveBeenCalledWith({ userId: 2, online: true });
    });

    it('send_message resuelve con el mensaje y recipientOnline', async () => {
        const { socket, handle } = setup();
        socket.emit('connect');
        const pending = handle.sendMessage(4, 'Hola');
        const sent = socket.sent[0];
        expect(sent).toMatchObject({ event: 'send_message', payload: { conversationId: 4, content: 'Hola' } });
        sent.ack({ ok: true, data: { id: 9 }, recipientOnline: false });
        await expect(pending).resolves.toEqual({ message: { id: 9 }, recipientOnline: false });
    });

    it('un ack con error rechaza con el mensaje del backend', async () => {
        const { socket, handle } = setup();
        socket.emit('connect');
        const pending = handle.sendMessage(4, ' ');
        socket.sent[0].ack({ ok: false, message: 'No se puede enviar un mensaje vacío' });
        await expect(pending).rejects.toThrow('No se puede enviar un mensaje vacío');
    });

    it('sin conexión no emite y rechaza (la vista usa el respaldo HTTP)', async () => {
        const { socket, handle } = setup();
        await expect(handle.markRead(4)).rejects.toThrow('Sin conexión');
        expect(socket.sent).toHaveLength(0);
    });

    it('get_presence devuelve los estados', async () => {
        const { socket, handle } = setup();
        socket.emit('connect');
        const pending = handle.getPresence([2]);
        socket.sent[0].ack({ ok: true, data: [{ userId: 2, online: true }] });
        await expect(pending).resolves.toEqual([{ userId: 2, online: true }]);
    });

    it('close quita listeners y desconecta', () => {
        const { socket, handle, onMessage } = setup();
        handle.close();
        expect(socket.disconnected).toBe(true);
        socket.emit('message_received', { id: 1 });
        expect(onMessage).not.toHaveBeenCalled();
    });
});
