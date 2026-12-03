import { FieldLayout } from '@/lib/field-layouts';
import { lineProps } from './lineStyle';

// Cancha de voleibol (18 × 9): red central y líneas de ataque a 3 m
export default function VolleyballLines({ layout }: { layout: FieldLayout }) {
    const { width, height } = layout;
    const line = lineProps(layout);
    const mid = width / 2;
    return (
        <>
            <rect x={0} y={0} width={width} height={height} {...line} />
            <line x1={mid} y1={-0.5} x2={mid} y2={height + 0.5} {...line} strokeWidth={line.strokeWidth * 2} />
            <line x1={mid - 3} y1={0} x2={mid - 3} y2={height} {...line} />
            <line x1={mid + 3} y1={0} x2={mid + 3} y2={height} {...line} />
        </>
    );
}
