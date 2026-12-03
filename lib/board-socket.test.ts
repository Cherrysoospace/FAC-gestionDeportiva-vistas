import { EventEmitter } from 'events';
import { describe, expect, it, vi } from 'vitest';
import { BoardSocketConnectOptions, BoardSocketLike, BoardSocketStatus, connectBoardSocket, sportsSocketOrigin } from './board-socket';
import { Board } from '@/types/sports';

class FakeSocket extends EventEmitter {
    sent: Array<{ event: string; args: unknown[] }> = [];
    disconnected = false;
    emit(event: string, ...args: unknown[]): boolean {
        if (['join_match', 'leave_match'].includes(event)) {
            this.sent.push({ event, args });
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
    const onBoard = vi.fn();
    const statuses: BoardSocketStatus[] = [];
    let token: string | null = 'tk';
    const factory = vi.fn((_url: string, _options: BoardSocketConnectOptions) => socket as unknown as BoardSocketLike);
    const cleanup = connectBoardSocket({ matchId: 7, getToken: () => token, onBoard, onStatus: (s) => statuses.push(s) }, factory);
    return { socket, onBoard, statuses, factory, cleanup, setToken: (next: string | null) => (token = next) };
}

describe('connectBoardSocket', () => {
    it('se une al partido al conectar y en cada reconexión', () => {
        const { socket } = setup();
        socket.emit('connect');
        socket.emit('connect');
        expect(socket.sent.filter((m) => m.event === 'join_match')).toHaveLength(2);
        expect(socket.sent[0].args[0]).toEqual({ matchId: 7 });
    });

    it('usa el namespace, el token y websocket', () => {
        const { factory } = setup();
        const [url, options] = factory.mock.calls[0];
        expect(url).toBe(`${sportsSocketOrigin()}/match-positions`);
        expect(options.transports).toEqual(['websocket']);
        const cb = vi.fn();
        options.auth(cb);
        expect(cb).toHaveBeenCalledWith({ token: 'tk' });
    });

    it('cada reconexión usa el token vigente', () => {
        const { factory, setToken } = setup();
        setToken('nuevo');
        const cb = vi.fn();
        factory.mock.calls[0][1].auth(cb);
        expect(cb).toHaveBeenCalledWith({ token: 'nuevo' });
    });

    it('sin token queda unauthorized y no conecta', () => {
        const factory = vi.fn();
        const statuses: BoardSocketStatus[] = [];
        connectBoardSocket({ matchId: 7, getToken: () => null, onBoard: vi.fn(), onStatus: (s) => statuses.push(s) }, factory);
        expect(statuses).toEqual(['unauthorized']);
        expect(factory).not.toHaveBeenCalled();
    });

    it('entrega board_updated a onBoard', () => {
        const { socket, onBoard } = setup();
        const board = { matchId: 7 } as unknown as Board;
        socket.emit('board_updated', board);
        expect(onBoard).toHaveBeenCalledWith(board);
    });

    it('auth_error deja el estado unauthorized', () => {
        const { socket, statuses } = setup();
        socket.emit('auth_error', { message: 'x' });
        socket.emit('disconnect');
        expect(statuses[statuses.length - 1]).toBe('unauthorized');
    });

    it('la limpieza sale del partido, desconecta y quita listeners', () => {
        const { socket, onBoard, cleanup } = setup();
        cleanup();
        expect(socket.sent[socket.sent.length - 1].event).toBe('leave_match');
        expect(socket.disconnected).toBe(true);
        socket.emit('board_updated', {});
        expect(onBoard).not.toHaveBeenCalled();
    });
});

describe('sportsSocketOrigin', () => {
    it('quita el prefijo de la API', () => {
        expect(sportsSocketOrigin('http://localhost:3001/gestion-deportiva')).toBe('http://localhost:3001');
    });
});
