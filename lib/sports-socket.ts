import { SPORTS_API_URL } from './sports-api';

// Origen de ms-sports (sin el prefijo /gestion-deportiva) donde viven los sockets.
export function sportsSocketOrigin(apiUrl: string = SPORTS_API_URL): string {
    return new URL(apiUrl).origin;
}

export interface SportsSocketConnectOptions {
    // Se evalúa en cada intento de conexión/reconexión para usar el token vigente
    auth: (callback: (data: { token: string }) => void) => void;
    transports: string[];
}

// Opciones comunes de los sockets de ms-sports (pizarra y chat).
export function sportsSocketOptions(getToken: () => string | null): SportsSocketConnectOptions {
    return {
        auth: (callback) => callback({ token: getToken() ?? '' }),
        transports: ['websocket']
    };
}
