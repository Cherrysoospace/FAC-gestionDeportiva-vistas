import { describe, expect, it } from 'vitest';
import { CHAT_MESSAGES, validateChatMessage, validateRecipientEmail } from './chat-form';

describe('validateChatMessage', () => {
    it.each(['', '   ', '\n\t'])('rechaza vacío o solo espacios (%j)', (content) => {
        expect(validateChatMessage(content)).toBe('No se puede enviar un mensaje vacío');
    });

    it('acepta texto y limita a 1000 caracteres como el backend', () => {
        expect(validateChatMessage(' Hola ')).toBeNull();
        expect(validateChatMessage('a'.repeat(1000))).toBeNull();
        expect(validateChatMessage('a'.repeat(1001))).toBe(CHAT_MESSAGES.longMessage);
    });
});

describe('validateRecipientEmail', () => {
    it('exige el correo y su formato', () => {
        expect(validateRecipientEmail('  ')).toBe('El correo del destinatario es obligatorio');
        expect(validateRecipientEmail('juan')).toBe('El correo del destinatario no es válido');
        expect(validateRecipientEmail(' Juan.Perez@Ejemplo.com ')).toBeNull();
    });

    it('limita el largo', () => {
        expect(validateRecipientEmail(`${'a'.repeat(150)}@x.co`)).toBe(CHAT_MESSAGES.emailTooLong);
    });
});
