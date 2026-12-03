'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/layout/context/authcontext';
import { needsProfileOnboarding } from '@/lib/profile-onboarding';

// Envía a "Completa tu perfil" a quien aún no tiene ningún rol, una vez cargados sus permisos.
export function useProfileOnboardingRedirect() {
    const router = useRouter();
    const { user, roles, permissionsStatus } = useAuth();

    const mustComplete = Boolean(user) && permissionsStatus === 'ready' && needsProfileOnboarding(roles);

    useEffect(() => {
        if (mustComplete) router.replace('/completar-perfil');
    }, [mustComplete, router]);
}
