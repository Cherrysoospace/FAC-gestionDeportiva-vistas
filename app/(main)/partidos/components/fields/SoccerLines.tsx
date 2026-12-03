import { FieldLayout } from '@/lib/field-layouts';
import { LINE_COLOR, lineProps } from './lineStyle';

// Borde, medio campo, círculo central, áreas y arcos (105 × 68)
export default function SoccerLines({ layout }: { layout: FieldLayout }) {
    const { width, height } = layout;
    const line = lineProps(layout);
    const mid = width / 2;
    const midY = height / 2;
    return (
        <>
            <rect x={0} y={0} width={width} height={height} {...line} />
            <line x1={mid} y1={0} x2={mid} y2={height} {...line} />
            <circle cx={mid} cy={midY} r={9.15} {...line} />
            <circle cx={mid} cy={midY} r={0.5} fill={LINE_COLOR} />
            <rect x={0} y={midY - 20.15} width={16.5} height={40.3} {...line} />
            <rect x={width - 16.5} y={midY - 20.15} width={16.5} height={40.3} {...line} />
            <rect x={0} y={midY - 9.15} width={5.5} height={18.3} {...line} />
            <rect x={width - 5.5} y={midY - 9.15} width={5.5} height={18.3} {...line} />
            <rect x={-2} y={midY - 3.66} width={2} height={7.32} {...line} />
            <rect x={width} y={midY - 3.66} width={2} height={7.32} {...line} />
        </>
    );
}
