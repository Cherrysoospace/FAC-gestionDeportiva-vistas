// Canchas de la pizarra (HU-GC-09): cada deporte se dibuja con sus proporciones reales.
// Para agregar un deporte: nueva entrada en FIELD_LAYOUTS, una regla en LAYOUT_RULES
// y su dibujo en components/fields (no se modifica la pizarra).

export type FieldLayoutKey = 'soccer' | 'futsal' | 'basketball' | 'volleyball' | 'generic';

export interface FieldLayout {
    key: FieldLayoutKey;
    label: string;
    // Medidas reales (m); también son las unidades del SVG
    width: number;
    height: number;
    surface: string;
    // Franjas verticales alternas opcionales (césped)
    stripes?: [string, string];
}

export const FIELD_LAYOUTS: Record<FieldLayoutKey, FieldLayout> = {
    soccer: { key: 'soccer', label: 'Fútbol', width: 105, height: 68, surface: '#2f7d32', stripes: ['#2e7d32', '#33873a'] },
    futsal: { key: 'futsal', label: 'Fútbol de salón', width: 40, height: 20, surface: '#1f6f8b' },
    basketball: { key: 'basketball', label: 'Baloncesto', width: 28, height: 15, surface: '#c88a4a' },
    volleyball: { key: 'volleyball', label: 'Voleibol', width: 18, height: 9, surface: '#d9822b' },
    generic: { key: 'generic', label: 'Cancha', width: 100, height: 60, surface: '#475569' }
};

// Orden importa: "fútbol de salón" debe evaluarse antes que "fútbol"
const LAYOUT_RULES: { pattern: RegExp; key: FieldLayoutKey }[] = [
    { pattern: /futbol de salon|futsal|microfutbol|futbol sala/, key: 'futsal' },
    { pattern: /futbol|soccer/, key: 'soccer' },
    { pattern: /baloncesto|basquet|basketball/, key: 'basketball' },
    { pattern: /voleibol|volleyball|voley/, key: 'volleyball' }
];

function normalize(text: string): string {
    return text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();
}

export function resolveFieldLayout(sportName: string | null | undefined): FieldLayout {
    if (!sportName) return FIELD_LAYOUTS.generic;
    const name = normalize(sportName);
    const rule = LAYOUT_RULES.find(({ pattern }) => pattern.test(name));
    return FIELD_LAYOUTS[rule ? rule.key : 'generic'];
}

// Margen alrededor de la cancha (proporcional) para ver arcos y bordes
export function fieldViewBox(layout: FieldLayout): string {
    const margin = layout.width * 0.03;
    return `${-margin} ${-margin} ${layout.width + margin * 2} ${layout.height + margin * 2}`;
}

export interface FieldPoint {
    cx: number;
    cy: number;
}

// x: 0 = lado local, 100 = lado visitante; y: 0 = arriba. Fuera de 0–100 se recorta.
export function toField(point: { x: number; y: number }, layout: FieldLayout): FieldPoint {
    const clamp = (value: number) => Math.min(100, Math.max(0, value));
    return { cx: (clamp(point.x) / 100) * layout.width, cy: (clamp(point.y) / 100) * layout.height };
}
