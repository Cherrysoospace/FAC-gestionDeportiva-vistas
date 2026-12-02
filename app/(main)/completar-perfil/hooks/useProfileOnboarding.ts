'use client';

import { useCallback, useState } from 'react';
import { useAuth } from '@/layout/context/authcontext';
import { ApiRequestError } from '@/lib/api';
import { describeError } from '@/lib/api-errors';
import { assignMyRole } from '@/lib/profile-roles-api';
import { ActionResult } from '@/types/action';
import { SelfAssignableRole } from '@/types/security';

// Elección de rol deportivo: autoasigna el rol y refresca los permisos del usuario.
export function useProfileOnboarding() {
    const { hasRole, refreshPermissions } = useAuth();
    const [pendingRole, setPendingRole] = useState<SelfAssignableRole | null>(null);
    const [error, setError] = useState<string | null>(null);

    const chooseRole = useCallback(
        async (role: SelfAssignableRole): Promise<ActionResult> => {
            setPendingRole(role);
            setError(null);
            try {
                try {
                    await assignMyRole(role);
                } catch (cause) {
                    // 409: ya tenía el rol, no es un error para el usuario
                    if (!(cause instanceof ApiRequestError && cause.status === 409)) throw cause;
                }
                await refreshPermissions();
                return { ok: true };
            } catch (cause) {
                const message = describeError(cause);
                setError(message);
                return { ok: false, error: message };
            } finally {
                setPendingRole(null);
            }
        },
        [refreshPermissions]
    );

    return { hasRole, pendingRole, error, chooseRole };
}
