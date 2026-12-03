'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/layout/context/authcontext';
import { ApiRequestError } from '@/lib/api';
import { MY_FAN_VIEW_ENDPOINTS } from '@/lib/fan-constants';
import { getMyFanProfile } from '@/lib/fans-api';
import { LinkedProfileKind } from '@/lib/linked-profile';
import { MY_PLAYER_VIEW_ENDPOINTS } from '@/lib/player-constants';
import { getMyPlayerProfile } from '@/lib/players-api';

interface LinkedProfileData {
    document: string | null;
    fullName: string | null;
}

const EMPTY: LinkedProfileData = { document: null, fullName: null };

async function fetchLinkedProfile(kind: LinkedProfileKind, signal: AbortSignal): Promise<LinkedProfileData> {
    const profile = kind === 'fan' ? await getMyFanProfile(signal) : await getMyPlayerProfile(signal);
    return { document: profile.documentNumber, fullName: profile.fullName };
}

/**
 * Documento y nombre del OTRO perfil del usuario (`kind`), para prellenar y mantener un único documento.
 * Sin permiso de consulta no llama a la API; 404 u otros errores equivalen a "sin datos" y no bloquean el formulario.
 */
export function useLinkedProfileDocument(kind: LinkedProfileKind) {
    const { hasPermissionUrl } = useAuth();
    const requirements = kind === 'fan' ? MY_FAN_VIEW_ENDPOINTS : MY_PLAYER_VIEW_ENDPOINTS;
    const allowed = requirements.every((endpoint) => hasPermissionUrl(endpoint.url, endpoint.method));

    const [data, setData] = useState<LinkedProfileData>(EMPTY);
    const [loading, setLoading] = useState(allowed);

    useEffect(() => {
        if (!allowed) {
            setData(EMPTY);
            setLoading(false);
            return;
        }
        const controller = new AbortController();
        setLoading(true);

        fetchLinkedProfile(kind, controller.signal)
            .then(setData)
            .catch((cause) => {
                if (controller.signal.aborted) return;
                // 404 = no tiene ese perfil; cualquier otro error se ignora
                if (!(cause instanceof ApiRequestError) || cause.status !== 404) console.warn('No se pudo consultar el perfil vinculado', cause);
                setData(EMPTY);
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });

        return () => controller.abort();
    }, [kind, allowed]);

    return { ...data, loading };
}
