'use client';

import Link from 'next/link';
import { Button } from 'primereact/button';
import { Tag } from 'primereact/tag';
import { SportsProfileOption } from '@/lib/profile-onboarding';

interface ProfileOptionCardProps {
    option: SportsProfileOption;
    chosen: boolean;
    loading: boolean;
    disabled: boolean;
    onChoose: () => void;
}

const ACTION_NAME: Record<SportsProfileOption['role'], string> = {
    AFICIONADO: 'hincha',
    JUGADOR: 'jugador'
};

export default function ProfileOptionCard({ option, chosen, loading, disabled, onChoose }: ProfileOptionCardProps) {
    const name = ACTION_NAME[option.role];

    return (
        <div className="card h-full flex flex-column gap-3 mb-0">
            <div className="flex align-items-center justify-content-between">
                <span className="flex align-items-center justify-content-center border-circle bg-primary-100 text-primary" style={{ width: '3rem', height: '3rem' }}>
                    <i className={`pi ${option.icon} text-2xl`} aria-hidden="true" />
                </span>
                {chosen && <Tag value="Elegido" severity="success" />}
            </div>
            <div>
                <h3 className="text-900 text-xl font-semibold mt-0 mb-2">{option.label}</h3>
                <p className="text-600 m-0">{option.description}</p>
            </div>
            <div className="mt-auto">
                {chosen ? (
                    <Link href={option.profilePath} className="p-button w-full justify-content-center gap-2">
                        <span className="font-bold">{`Completar mi perfil de ${name}`}</span>
                        <i className="pi pi-arrow-right" aria-hidden="true" />
                    </Link>
                ) : (
                    <Button type="button" label={`Quiero ser ${name}`} icon="pi pi-check" className="w-full" loading={loading} disabled={disabled} onClick={onChoose} />
                )}
            </div>
        </div>
    );
}
