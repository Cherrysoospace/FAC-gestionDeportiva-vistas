'use client';

import { useRef } from 'react';
import { Message } from 'primereact/message';
import { Toast } from 'primereact/toast';
import PageHeader from '@/components/ui/PageHeader';
import { SPORTS_PROFILE_OPTIONS, SportsProfileOption } from '@/lib/profile-onboarding';
import ProfileOptionCard from './components/ProfileOptionCard';
import { useProfileOnboarding } from './hooks/useProfileOnboarding';

export default function CompleteProfilePage() {
    const toast = useRef<Toast>(null);
    const { hasRole, pendingRole, error, chooseRole } = useProfileOnboarding();

    const handleChoose = async (option: SportsProfileOption) => {
        const result = await chooseRole(option.role);
        if (result.ok) {
            toast.current?.show({ severity: 'success', summary: 'Listo', detail: `Elegiste: ${option.label}. Completa tu perfil cuando quieras.`, life: 4000 });
        }
    };

    return (
        <>
            <Toast ref={toast} />
            <PageHeader title="Completa tu perfil" subtitle="Elige cómo usarás la plataforma. Puedes ser hincha y jugador a la vez." />

            {error && <Message severity="error" text={error} className="w-full mb-4" />}

            <div className="grid">
                {SPORTS_PROFILE_OPTIONS.map((option) => (
                    <div key={option.role} className="col-12 md:col-6">
                        <ProfileOptionCard
                            option={option}
                            chosen={hasRole(option.role)}
                            loading={pendingRole === option.role}
                            disabled={pendingRole !== null}
                            onChoose={() => void handleChoose(option)}
                        />
                    </div>
                ))}
            </div>
        </>
    );
}
