export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MAX_EMAIL_LENGTH = 150;

export function normalizeEmail(value: string): string {
    return value.trim().toLowerCase();
}
