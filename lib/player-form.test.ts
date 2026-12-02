import { describe, expect, it } from 'vitest';
import { ageOn, EMPTY_PLAYER_FORM, MyPlayerFormValues, PlayerFormValues, toCreatePlayerPayload, toMyPlayerFormValues, toPlayerFormValues, toRegisterMyPlayerPayload, toUpdateMyPlayerPayload, toUpdatePlayerPayload, validateMyPlayerForm, validatePlayerForm } from './player-form';
import { formatHeight, normalizeDocument } from './player-labels';
import { MyPlayer, Player } from '@/types/sports';

const TODAY = new Date(2026, 10, 19);

const PLAYER: Player = {
    id: 4,
    fullName: 'Juan Pérez',
    documentNumber: '1053245678',
    birthDate: '2002-05-10',
    age: 24,
    nationality: 'Colombia',
    position: 'DEL',
    heightCm: 180,
    dominantFoot: 'RIGHT',
    active: true,
    currentTeams: []
};

const VALID: PlayerFormValues = toPlayerFormValues(PLAYER);

describe('validatePlayerForm', () => {
    it('exige los campos obligatorios', () => {
        const errors = validatePlayerForm(EMPTY_PLAYER_FORM, TODAY);
        expect(Object.keys(errors).sort()).toEqual(['birthDate', 'documentNumber', 'fullName', 'heightCm', 'nationality', 'position']);
    });

    it('acepta el documento con puntos (se normaliza) y rechaza caracteres inválidos', () => {
        expect(validatePlayerForm({ ...VALID, documentNumber: '1.053.245.678' }, TODAY)).toEqual({});
        expect(validatePlayerForm({ ...VALID, documentNumber: '12#45' }, TODAY).documentNumber).toBeDefined();
    });

    it('valida fecha futura, edad y altura como el backend', () => {
        expect(validatePlayerForm({ ...VALID, birthDate: new Date(2026, 10, 20) }, TODAY).birthDate).toContain('futura');
        expect(validatePlayerForm({ ...VALID, birthDate: new Date(1940, 0, 1) }, TODAY).birthDate).toContain('entre 5 y 80');
        expect(validatePlayerForm({ ...VALID, heightCm: 99 }, TODAY).heightCm).toContain('entre 100 y 250');
    });
});

describe('payloads de jugador', () => {
    it('normaliza el documento y envía la fecha como YYYY-MM-DD', () => {
        expect(toCreatePlayerPayload({ ...VALID, documentNumber: '1.053 245.678', fullName: ' Juan Pérez ' })).toMatchObject({ fullName: 'Juan Pérez', documentNumber: '1053245678', birthDate: '2002-05-10' });
    });

    it('al editar solo envía lo que cambió; quitar el pie dominante envía null', () => {
        expect(toUpdatePlayerPayload(VALID, PLAYER)).toEqual({});
        expect(toUpdatePlayerPayload({ ...VALID, dominantFoot: null, heightCm: 182 }, PLAYER)).toEqual({ dominantFoot: null, heightCm: 182 });
    });
});

describe('utilidades', () => {
    it('calcula la edad según si ya cumplió años', () => {
        expect(ageOn(new Date(2000, 10, 19), TODAY)).toBe(26);
        expect(ageOn(new Date(2000, 10, 20), TODAY)).toBe(25);
    });

    it('formatea altura y documento', () => {
        expect(formatHeight(180)).toBe('1,80 m');
        expect(normalizeDocument(' cc 1.234-5 ')).toBe('CC1234-5');
    });
});

describe('perfil propio del jugador', () => {
    const MY_PLAYER: MyPlayer = { ...PLAYER, securityUserId: 9, email: 'juan@ejemplo.com' };
    const MY_VALUES: MyPlayerFormValues = toMyPlayerFormValues(MY_PLAYER);

    it('prellena nombre y correo cuando no hay perfil', () => {
        const values = toMyPlayerFormValues(null, 'Juan Pérez', 'juan@ejemplo.com');
        expect(values.fullName).toBe('Juan Pérez');
        expect(values.email).toBe('juan@ejemplo.com');
    });

    it('el correo es opcional pero se valida su formato', () => {
        expect(validateMyPlayerForm({ ...MY_VALUES, email: '' }, TODAY)).toEqual({});
        expect(validateMyPlayerForm({ ...MY_VALUES, email: 'no-es-correo' }, TODAY).email).toContain('formato');
        expect(validateMyPlayerForm({ ...MY_VALUES, email: 'a@b.co' }, TODAY)).toEqual({});
    });

    it('arma el payload de registro normalizado y omite el correo vacío', () => {
        const payload = toRegisterMyPlayerPayload({ ...MY_VALUES, documentNumber: '1.053.245.678', fullName: '  Juan Pérez ', email: '  JUAN@Ejemplo.com ' });
        expect(payload).toEqual({
            fullName: 'Juan Pérez',
            documentNumber: '1053245678',
            birthDate: '2002-05-10',
            nationality: 'Colombia',
            position: 'DEL',
            heightCm: 180,
            dominantFoot: 'RIGHT',
            email: 'juan@ejemplo.com'
        });
        expect(toRegisterMyPlayerPayload({ ...MY_VALUES, email: '  ' })).not.toHaveProperty('email');
    });

    it('en la actualización envía solo lo que cambió', () => {
        expect(toUpdateMyPlayerPayload(MY_PLAYER, MY_VALUES)).toEqual({});
        expect(toUpdateMyPlayerPayload(MY_PLAYER, { ...MY_VALUES, position: 'MC', dominantFoot: null, email: 'Nuevo@Ejemplo.com' })).toEqual({
            position: 'MC',
            dominantFoot: null,
            email: 'nuevo@ejemplo.com'
        });
    });

    it('nunca envía active ni deja el correo vacío', () => {
        const payload = toUpdateMyPlayerPayload(MY_PLAYER, { ...MY_VALUES, active: false, email: '' });
        expect(payload).toEqual({});
    });
});
