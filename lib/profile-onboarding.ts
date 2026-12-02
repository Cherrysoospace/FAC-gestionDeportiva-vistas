import { RoleSummary, SelfAssignableRole } from '@/types/security';

export interface SportsProfileOption {
    role: SelfAssignableRole;
    label: string;
    description: string;
    icon: string;
    profilePath: string;
}

export const SPORTS_PROFILE_OPTIONS: SportsProfileOption[] = [
    {
        role: 'AFICIONADO',
        label: 'Hincha (aficionado)',
        description: 'Sigue a tus equipos favoritos, compra boletos y apuesta en los partidos.',
        icon: 'pi-heart',
        profilePath: '/mi-aficionado'
    },
    {
        role: 'JUGADOR',
        label: 'Jugador',
        description: 'Crea tu perfil deportivo con tus equipos y habilidades.',
        icon: 'pi-user-edit',
        profilePath: '/mi-jugador'
    }
];

/** Solo quien no tiene ningún rol activo debe completar su perfil (no aplica a administradores ni a quien ya eligió). */
export function needsProfileOnboarding(roles: RoleSummary[]): boolean {
    return !roles.some((role) => role.active !== false);
}
