import { CHAT_MAX_MESSAGE_LENGTH } from './chat-constants';
import { EMAIL_REGEX, MAX_EMAIL_LENGTH, normalizeEmail } from './email';

// Mismos mensajes que ms-sports (ChatRulesPolicy y StartConversationDto).
export const CHAT_MESSAGES = {
    emptyMessage: 'No se puede enviar un mensaje vacío',
    longMessage: `El mensaje no puede superar ${CHAT_MAX_MESSAGE_LENGTH} caracteres`,
    emailRequired: 'El correo del destinatario es obligatorio',
    emailInvalid: 'El correo del destinatario no es válido',
    emailTooLong: `El correo no puede superar ${MAX_EMAIL_LENGTH} caracteres`
} as const;

/** Criterio 13: null si el mensaje se puede enviar; si no, el motivo. */
export function validateChatMessage(content: string): string | null {
    const text = content.trim();
    if (!text) return CHAT_MESSAGES.emptyMessage;
    if (text.length > CHAT_MAX_MESSAGE_LENGTH) return CHAT_MESSAGES.longMessage;
    return null;
}

/** Criterio 3: null si el correo del destinatario es válido; si no, el motivo. */
export function validateRecipientEmail(email: string): string | null {
    const value = normalizeEmail(email);
    if (!value) return CHAT_MESSAGES.emailRequired;
    if (value.length > MAX_EMAIL_LENGTH) return CHAT_MESSAGES.emailTooLong;
    if (!EMAIL_REGEX.test(value)) return CHAT_MESSAGES.emailInvalid;
    return null;
}
