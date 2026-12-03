'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApiRequestError } from '@/lib/api';
import { describeError } from '@/lib/api-errors';
import { FormActionResult, runFormAction } from '@/lib/form-action';
import { getMyPlayerProfile, registerMyPlayerProfile, updateMyPlayerProfile } from '@/lib/players-api';
import { MyPlayer, RegisterMyPlayerPayload, UpdateMyPlayerPayload } from '@/types/sports';

export function useMyPlayerProfile() {
    const [player, setPlayer] = useState<MyPlayer | null>(null);
    const [notRegistered, setNotRegistered] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError(null);

        getMyPlayerProfile(controller.signal)
            .then((profile) => {
                setPlayer(profile);
                setNotRegistered(false);
            })
            .catch((cause) => {
                if (controller.signal.aborted) return;
                if (cause instanceof ApiRequestError && cause.status === 404) {
                    setPlayer(null);
                    setNotRegistered(true);
                } else {
                    setError(describeError(cause));
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });

        return () => controller.abort();
    }, [reloadKey]);

    const reload = useCallback(() => setReloadKey((key) => key + 1), []);

    const registerProfile = useCallback(
        (payload: RegisterMyPlayerPayload): Promise<FormActionResult> =>
            runFormAction(async () => {
                setPlayer(await registerMyPlayerProfile(payload));
                setNotRegistered(false);
            }),
        []
    );

    const updateProfile = useCallback(
        (payload: UpdateMyPlayerPayload): Promise<FormActionResult> =>
            runFormAction(async () => {
                setPlayer(await updateMyPlayerProfile(payload));
            }),
        []
    );

    return { player, notRegistered, loading, error, reload, registerProfile, updateProfile };
}
