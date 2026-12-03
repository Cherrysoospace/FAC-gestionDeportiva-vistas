// Utilidades de la pizarra (HU-GC-09); la conversión a cancha está en field-layouts.ts

// 'Juan Pérez' → 'JP'
export function playerInitials(fullName: string): string {
    return fullName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word.charAt(0).toUpperCase())
        .join('');
}

// Segundos desde el último registro, para avisar si la pizarra quedó sin datos nuevos
export function secondsSince(isoDate: string, now = Date.now()): number {
    return Math.max(0, Math.round((now - new Date(isoDate).getTime()) / 1000));
}
