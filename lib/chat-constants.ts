import { EndpointRequirement } from '@/types/security';
import { SPORTS_PERMISSION_PREFIX } from './sports-api';

const CONVERSATIONS = `${SPORTS_PERMISSION_PREFIX}/me/conversations`;

// Chat entre usuarios (HU-GH-01): rutas del Aficionado y del Jugador. El socket /chat
// exige el mismo permiso que listar las conversaciones.
export const CHAT_VIEW_ENDPOINTS: EndpointRequirement[] = [{ url: CONVERSATIONS, method: 'GET' }];

export const CHAT_RECIPIENT_ENDPOINT: EndpointRequirement = { url: `${CONVERSATIONS}/recipient`, method: 'GET' };

export const CHAT_START_ENDPOINT: EndpointRequirement = { url: CONVERSATIONS, method: 'POST' };

export const CHAT_SEND_ENDPOINT: EndpointRequirement = { url: `${CONVERSATIONS}/{id}/messages`, method: 'POST' };

// Mismo largo máximo que ChatRulesPolicy.MAX_MESSAGE_LENGTH en ms-sports
export const CHAT_MAX_MESSAGE_LENGTH = 1000;

export const CHAT_PRIVACY_NOTE = 'Las conversaciones son privadas entre dos personas.';
