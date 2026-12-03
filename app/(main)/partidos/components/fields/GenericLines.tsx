import { FieldLayout } from '@/lib/field-layouts';
import { LINE_COLOR, lineProps } from './lineStyle';

// Espacio neutro para deportes sin dibujo propio: borde, línea y círculo centrales
export default function GenericLines({ layout }: { layout: FieldLayout }) {
    const { width, height } = layout;
    const line = lineProps(layout);
    return (
        <>
            <rect x={0} y={0} width={width} height={height} {...line} />
            <line x1={width / 2} y1={0} x2={width / 2} y2={height} {...line} />
            <circle cx={width / 2} cy={height / 2} r={height * 0.12} {...line} />
            <circle cx={width / 2} cy={height / 2} r={0.5} fill={LINE_COLOR} />
        </>
    );
}
