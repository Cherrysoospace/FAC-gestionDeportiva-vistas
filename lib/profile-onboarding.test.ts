import { describe, expect, it } from 'vitest';
import { needsProfileOnboarding, SPORTS_PROFILE_OPTIONS } from './profile-onboarding';
import { RoleSummary } from '@/types/security';

const role = (name: string, active = true): RoleSummary => ({ id: 1, name, description: '', active });

describe('needsProfileOnboarding', () => {
    it('requiere onboarding sin roles', () => {
        expect(needsProfileOnboarding([])).toBe(true);
    });

    it('requiere onboarding si todos los roles están inactivos', () => {
        expect(needsProfileOnboarding([role('JUGADOR', false)])).toBe(true);
    });

    it('no requiere onboarding con un rol activo', () => {
        expect(needsProfileOnboarding([role('AFICIONADO')])).toBe(false);
        expect(needsProfileOnboarding([role('ADMIN')])).toBe(false);
    });
});

describe('SPORTS_PROFILE_OPTIONS', () => {
    it('ofrece hincha y jugador con su ruta de perfil', () => {
        expect(SPORTS_PROFILE_OPTIONS.map((option) => [option.role, option.profilePath])).toEqual([
            ['AFICIONADO', '/mi-aficionado'],
            ['JUGADOR', '/mi-jugador']
        ]);
    });
});
