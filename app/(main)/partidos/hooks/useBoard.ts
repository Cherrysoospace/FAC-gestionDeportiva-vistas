'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { describeError } from '@/lib/api-errors';
import { BoardSocketStatus, connectBoardSocket } from '@/lib/board-socket';
import { getBoard, getMatch } from '@/lib/matches-api';
import { getStoredSession } from '@/lib/session';
import { Board, Match } from '@/types/sports';

/**
 * Pizarra (HU-GC-09): carga inicial por REST y, con el partido en curso,
 * recibe cada actualización por Socket.IO (`board_updated`). Se desconecta
 * cuando el partido deja de estar en curso.
 */
export function useBoard(matchId: number) {
    const [match, setMatch] = useState<Match | null>(null);
    const [board, setBoard] = useState<Board | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
    const [socketStatus, setSocketStatus] = useState<BoardSocketStatus>('connecting');
    const inFlight = useRef<AbortController | null>(null);

    const refresh = useCallback(async () => {
        if (inFlight.current) return;
        const controller = new AbortController();
        inFlight.current = controller;
        try {
            const next = await getBoard(matchId, controller.signal);
            setBoard(next);
            setError(null);
            setLastUpdate(new Date());
        } catch (cause) {
            if (!controller.signal.aborted) setError(describeError(cause));
        } finally {
            inFlight.current = null;
            setLoading(false);
        }
    }, [matchId]);

    useEffect(() => {
        const controller = new AbortController();
        getMatch(matchId, controller.signal)
            .then(setMatch)
            .catch((cause) => !controller.signal.aborted && setError(describeError(cause)));
        void refresh();
        return () => {
            controller.abort();
            inFlight.current?.abort();
            inFlight.current = null;
        };
    }, [matchId, refresh]);

    // Conexión por socket solo mientras el partido está en curso
    const live = board?.status === 'IN_PROGRESS';
    useEffect(() => {
        if (!live) return;
        setSocketStatus('connecting');
        return connectBoardSocket({
            matchId,
            getToken: () => getStoredSession()?.token ?? null,
            onBoard: (next) => {
                setBoard(next);
                setError(null);
                setLastUpdate(new Date());
            },
            onStatus: setSocketStatus
        });
    }, [live, matchId]);

    return { match, board, loading, error, lastUpdate, live, socketStatus, refresh };
}
