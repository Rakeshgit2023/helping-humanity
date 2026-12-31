import { apiClient } from '@/services/api/client';
import { ENDPOINTS } from '@/services/api/endpoints';

import type { ChatHistoryPage, ChatMessage } from '../types/chat.types';

interface ApiEnvelope<T> {
  message: string;
  data: T;
}

/** GET /request/:id/chat/history — oldest → newest. `before` pages further back. */
async function history(requestId: string, before?: string | null, limit = 40) {
  const { data } = await apiClient.get<ApiEnvelope<ChatHistoryPage>>(
    ENDPOINTS.chat.history(requestId),
    { params: { limit, ...(before && { before }) } },
  );
  return data.data;
}

/** POST /request/:id/chat/messages — used when the socket is offline. */
async function send(requestId: string, body: string, replyToMessageId: string | null) {
  const { data } = await apiClient.post<ApiEnvelope<ChatMessage>>(ENDPOINTS.chat.send(requestId), {
    body,
    replyToMessageId,
  });
  return data.data;
}

export const chatService = { history, send };
