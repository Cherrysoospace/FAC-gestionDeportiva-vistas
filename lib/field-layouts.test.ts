import { describe, expect, it } from 'vitest';
import { FIELD_LAYOUTS, fieldViewBox, resolveFieldLayout, toField } from './field-layouts';

describe('resolveFieldLayout', () => {
    it('reconoce deportes ignorando mayúsculas y tildes', () => {
        expect(resolveFieldLayout('Fútbol').key).toBe('soccer');
        expect(resolveFieldLayout('FÚTBOL').key).toBe('soccer');
        expect(resolveFieldLayout('Baloncesto').key).toBe('basketball');
        expect(resolveFieldLayout('Voleibol').key).toBe('volleyball');
    });

    it('fútbol de salón no se confunde con fútbol', () => {
        expect(resolveFieldLayout('Fútbol de salón').key).toBe('futsal');
        expect(resolveFieldLayout('  futbol   de  SALON ').key).toBe('futsal');
    });

    it('usa la cancha genérica si no hay coincidencia o nombre', () => {
        expect(resolveFieldLayout('Ajedrez').key).toBe('generic');
        expect(resolveFieldLayout(undefined).key).toBe('generic');
        expect(resolveFieldLayout(null).key).toBe('generic');
    });
});

describe('toField', () => {
    it('escala al tamaño del layout y recorta fuera de 0–100', () => {
        const { basketball } = FIELD_LAYOUTS;
        expect(toField({ x: 50, y: 50 }, basketball)).toEqual({ cx: 14, cy: 7.5 });
        expect(toField({ x: 120, y: -5 }, basketball)).toEqual({ cx: 28, cy: 0 });
    });
});

describe('fieldViewBox', () => {
    it('agrega margen alrededor de la cancha', () => {
        const [x, , w] = fieldViewBox(FIELD_LAYOUTS.soccer).split(' ').map(Number);
        expect(x).toBeLessThan(0);
        expect(w).toBeGreaterThan(105);
    });
});
