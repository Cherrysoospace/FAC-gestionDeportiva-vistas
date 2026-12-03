import { FieldLayout } from '@/lib/field-layouts';
import { LINE_COLOR, lineProps } from './lineStyle';

// Cancha de baloncesto (28 × 15): zona pintada, tiro libre, triple y aro
export default function BasketballLines({ layout }: { layout: FieldLayout }) {
    const { width, height } = layout;
    const line = lineProps(layout);
    const mid = width / 2;
    const midY = height / 2;
    const hoopX = 1.575;
    const arc = 6.75;
    const cornerY = 0.9;
    const cornerX = hoopX + Math.sqrt(arc ** 2 - (midY - cornerY) ** 2);
    const left = `M0,${cornerY} H${cornerX} A${arc},${arc} 0 0 1 ${cornerX},${height - cornerY} H0`;
    const right = `M${width},${cornerY} H${width - cornerX} A${arc},${arc} 0 0 0 ${width - cornerX},${height - cornerY} H${width}`;
    return (
        <>
            <rect x={0} y={0} width={width} height={height} {...line} />
            <line x1={mid} y1={0} x2={mid} y2={height} {...line} />
            <circle cx={mid} cy={midY} r={1.8} {...line} />
            <rect x={0} y={midY - 2.45} width={5.8} height={4.9} {...line} />
            <rect x={width - 5.8} y={midY - 2.45} width={5.8} height={4.9} {...line} />
            <circle cx={5.8} cy={midY} r={1.8} {...line} />
            <circle cx={width - 5.8} cy={midY} r={1.8} {...line} />
            <path d={left} {...line} />
            <path d={right} {...line} />
            <circle cx={hoopX} cy={midY} r={0.23} {...line} />
            <circle cx={width - hoopX} cy={midY} r={0.23} {...line} />
            <circle cx={mid} cy={midY} r={0.1} fill={LINE_COLOR} />
        </>
    );
}
