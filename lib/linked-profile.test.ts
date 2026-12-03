import { describe, expect, it } from 'vitest';
import { resolveLinkedDocumentField } from './linked-profile';

describe('resolveLinkedDocumentField', () => {
    it('sin el otro perfil no bloquea ni muestra ayuda', () => {
        expect(resolveLinkedDocumentField('fan', null, true)).toEqual({ locked: false, hint: null });
    });

    it('al registrar con el otro perfil bloquea y explica el origen', () => {
        expect(resolveLinkedDocumentField('player', '123', true)).toEqual({ locked: true, hint: 'Tomado de tu perfil de jugador' });
        expect(resolveLinkedDocumentField('fan', '123', true).hint).toBe('Tomado de tu perfil de aficionado');
    });

    it('al editar deja editable y avisa de la actualización', () => {
        const field = resolveLinkedDocumentField('fan', '123', false);
        expect(field.locked).toBe(false);
        expect(field.hint).toContain('también se actualizará en tu perfil de aficionado');
    });
});
