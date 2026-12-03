import { ComponentType } from 'react';
import { FieldLayout, FieldLayoutKey } from '@/lib/field-layouts';
import BasketballLines from './BasketballLines';
import FutsalLines from './FutsalLines';
import GenericLines from './GenericLines';
import SoccerLines from './SoccerLines';
import VolleyballLines from './VolleyballLines';

// Registro: un deporte nuevo = un dibujo aquí, sin tocar la pizarra
export const FIELD_LINES: Record<FieldLayoutKey, ComponentType<{ layout: FieldLayout }>> = {
    soccer: SoccerLines,
    futsal: FutsalLines,
    basketball: BasketballLines,
    volleyball: VolleyballLines,
    generic: GenericLines
};
