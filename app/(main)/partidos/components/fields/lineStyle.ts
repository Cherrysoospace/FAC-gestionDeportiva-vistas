import { FieldLayout } from '@/lib/field-layouts';

export const LINE_COLOR = 'rgba(255,255,255,0.85)';

// Trazo proporcional al tamaño de la cancha
export function lineProps(layout: FieldLayout) {
    return { stroke: LINE_COLOR, strokeWidth: layout.width * 0.0035, fill: 'none' };
}
