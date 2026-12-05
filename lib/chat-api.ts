import { sportsApiFetch, toQueryString } from './sports-api';
import { ChatConversation, ChatMessage, ReadReceipt, RecipientPreview, SentMessageResponse, StartConversationResponse } from '@/types/sports';

const BASE = '/me/conversations';

// GET /me/conversations?search= (criterio 11)
export function listMyConversations(search?: string, signal?: AbortSignal): Promise<ChatConversation[]> {
    return sportsApiFetch<ChatConversation[]>(`${BASE}${toQueryString({ search })}`, { signal });
}

// GET /me/conversations/recipient?email= (vista previa antes de "Iniciar chat")
export function previewRecipient(email: string, signal?: AbortSignal): Promise<RecipientPreview> {
    return sportsApiFetch<RecipientPreview>(`${BASE}/recipient${toQueryString({ email })}`, { signal });
}

// POST /me/conversations (criterios 3 y 7)
export function startConversation(recipientEmail: string): Promise<StartConversationResponse> {
    return sportsApiFetch<StartConversationResponse>(BASE, {
        method: 'POST',
        body: JSON.stringify({ recipientEmail })
    });
}

// GET /me/conversations/:id/messages (criterio 10)
export function listMessages(conversationId: number, query: { beforeId?: number; limit?: number } = {}, signal?: AbortSignal): Promise<ChatMessage[]> {
    return sportsApiFetch<ChatMessage[]>(`${BASE}/${conversationId}/messages${toQueryString(query)}`, { signal });
}

// POST /me/conversations/:id/messages: respaldo HTTP de send_message
export function sendMessageHttp(conversationId: number, content: string): Promise<SentMessageResponse> {
    return sportsApiFetch<SentMessageResponse>(`${BASE}/${conversationId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content })
    });
}

// PATCH /me/conversations/:id/read: respaldo HTTP de mark_read
export function markConversationReadHttp(conversationId: number): Promise<ReadReceipt> {
    return sportsApiFetch<ReadReceipt>(`${BASE}/${conversationId}/read`, { method: 'PATCH' });
}
