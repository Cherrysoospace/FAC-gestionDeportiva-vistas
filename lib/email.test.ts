import { describe, expect, it } from 'vitest';
import { EMAIL_REGEX, normalizeEmail } from './email';

describe('normalizeEmail', () => {
    it('quita espacios y pasa a minúsculas', () => {
        expect(normalizeEmail('  Juan@Ejemplo.COM ')).toBe('juan@ejemplo.com');
    });
});

describe('EMAIL_REGEX', () => {
    it('acepta correos válidos', () => {
        expect(EMAIL_REGEX.test('a@b.co')).toBe(true);
    });

    it('rechaza correos inválidos', () => {
        ['', 'sin-arroba', 'a@b', 'a b@c.co', '@b.co'].forEach((value) => expect(EMAIL_REGEX.test(value)).toBe(false));
    });
});
