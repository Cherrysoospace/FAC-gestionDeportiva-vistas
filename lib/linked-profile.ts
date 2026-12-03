/** Perfil "hermano" que se consulta para compartir el documento de identidad. */
export type LinkedProfileKind = 'fan' | 'player';

export interface LinkedDocumentField {
    /** El documento no se puede editar (se toma del otro perfil al registrar) */
    locked: boolean;
    /** Texto de ayuda bajo el campo; null si no aplica */
    hint: string | null;
}

const LABELS: Record<LinkedProfileKind, string> = { fan: 'aficionado', player: 'jugador' };

/**
 * Decide si se bloquea el documento y qué ayuda mostrar.
 * - Registro con el otro perfil existente: documento tomado de ese perfil y bloqueado.
 * - Edición con el otro perfil existente: editable, avisando que el cambio se replica.
 */
export function resolveLinkedDocumentField(kind: LinkedProfileKind, linkedDocument: string | null, isRegistering: boolean): LinkedDocumentField {
    if (!linkedDocument) return { locked: false, hint: null };
    const label = LABELS[kind];
    return isRegistering
        ? { locked: true, hint: `Tomado de tu perfil de ${label}` }
        : { locked: false, hint: `Si cambias tu documento, también se actualizará en tu perfil de ${label}` };
}
