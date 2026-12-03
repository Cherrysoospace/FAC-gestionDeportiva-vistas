import { io as defaultIo } from 'socket.io-client';
import { SPORTS_API_URL } from './sports-api';
import { Board } from '@/types/sports';

export type BoardSocketStatus = 'connecting' | 'connected' | 'reconnecting' | 'unauthorized' | 'error';

export interface JoinAck {
    ok: boolean;
    message?: string;
}

// Eventos del socket con la firma de su listener.
export interface BoardSocketEvents {
    connect: () => void;
    disconnect: () => void;
    connect_error: (error: Error) => void;
    board_updated: (board: Board) => void;
    auth_error: (error: { message: string }) => void;
}

// Subconjunto del Socket de socket.io-client que se usa aquí (facilita las pruebas).
export interface BoardSocketLike {
    on<E extends keyof BoardSocketEvents>(event: E, listener: BoardSocketEvents[E]): unknown;
    off<E extends keyof BoardSocketEvents>(event: E, listener: BoardSocketEvents[E]): unknown;
    emit(event: 'join_match', payload: { matchId: number }, ack: (ack: JoinAck) => void): unknown;
    emit(event: 'leave_match', payload: { matchId: number }): unknown;
    disconnect(): unknown;
    io?: {
        on(event: 'reconnect_attempt', listener: () => void): unknown;
        off(event: 'reconnect_attempt', listener: () => void): unknown;
    };
}

export interface BoardSocketConnectOptions {
    // Se evalúa en cada intento de conexión/reconexión para usar el token vigente
    auth: (callback: (data: { token: string }) => void) => void;
    transports: string[];
}

export type SocketFactory = (url: string, options: BoardSocketConnectOptions) => BoardSocketLike;

export const BOARD_NAMESPACE = '/match-positions';

export interface BoardSocketOptions {
    matchId: number;
    getToken: () => string | null;
    onBoard: (board: Board) => void;
    onStatus: (status: BoardSocketStatus) => void;
}

// Origen de ms-sports (sin el prefijo /gestion-deportiva) donde vive el socket.
export function sportsSocketOrigin(apiUrl: string = SPORTS_API_URL): string {
    return new URL(apiUrl).origin;
}

/**
 * Conecta con el namespace de posiciones, se une al partido (también tras cada
 * reconexión) y entrega cada `board_updated`. Devuelve la función de limpieza.
 */
export function connectBoardSocket(options: BoardSocketOptions, factory: SocketFactory = defaultIo as unknown as SocketFactory): () => void {
    const { matchId, getToken, onBoard, onStatus } = options;
    if (!getToken()) {
        onStatus('unauthorized');
        return () => undefined;
    }
    const socket = factory(`${sportsSocketOrigin()}${BOARD_NAMESPACE}`, {
        auth: (callback) => callback({ token: getToken() ?? '' }),
        transports: ['websocket']
    });
    let unauthorized = false;

    onStatus('connecting');

    const handleConnect = () => {
        socket.emit('join_match', { matchId }, (ack) => {
            if (!ack.ok) onStatus('error');
            else onStatus('connected');
        });
    };
    const handleBoard = (board: Board) => onBoard(board);
    const handleAuthError = () => {
        unauthorized = true;
        onStatus('unauthorized');
    };
    const handleDisconnect = () => {
        if (!unauthorized) onStatus('reconnecting');
    };
    const handleConnectError = () => {
        if (!unauthorized) onStatus('error');
    };
    const handleReconnectAttempt = () => {
        if (!unauthorized) onStatus('reconnecting');
    };

    socket.on('connect', handleConnect);
    socket.on('board_updated', handleBoard);
    socket.on('auth_error', handleAuthError);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.io?.on('reconnect_attempt', handleReconnectAttempt);

    return () => {
        socket.emit('leave_match', { matchId });
        socket.off('connect', handleConnect);
        socket.off('board_updated', handleBoard);
        socket.off('auth_error', handleAuthError);
        socket.off('disconnect', handleDisconnect);
        socket.off('connect_error', handleConnectError);
        socket.io?.off('reconnect_attempt', handleReconnectAttempt);
        socket.disconnect();
    };
}
