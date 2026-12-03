import { FieldLayout } from '@/lib/field-layouts';
import { LINE_COLOR, lineProps } from './lineStyle';

// Cancha de fútbol de salón (40 × 20): área con cuartos de círculo desde los postes
export default function FutsalLines({ layout }: { layout: FieldLayout }) {
    const { width, height } = layout;
    const line = lineProps(layout);
    const mid = width / 2;
    const midY = height / 2;
    const post = 1.5; // medio arco (arco de 3 m)
    const radius = 6;
    const top = midY - post;
    const bottom = midY + post;
    const left = `M0,${top - radius} A${radius},${radius} 0 0 1 ${radius},${top} L${radius},${bottom} A${radius},${radius} 0 0 1 0,${bottom + radius}`;
    const right = `M${width},${top - radius} A${radius},${radius} 0 0 0 ${width - radius},${top} L${width - radius},${bottom} A${radius},${radius} 0 0 0 ${width},${bottom + radius}`;
    return (
        <>
            <rect x={0} y={0} width={width} height={height} {...line} />
            <line x1={mid} y1={0} x2={mid} y2={height} {...line} />
            <circle cx={mid} cy={midY} r={3} {...line} />
            <circle cx={mid} cy={midY} r={0.2} fill={LINE_COLOR} />
            <path d={left} {...line} />
            <path d={right} {...line} />
            <rect x={-0.8} y={top} width={0.8} height={post * 2} {...line} />
            <rect x={width} y={top} width={0.8} height={post * 2} {...line} />
        </>
    );
}
