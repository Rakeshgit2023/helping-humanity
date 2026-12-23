import { SOCKET_EVENTS } from '@/constants/config';
import { apiClient } from '@/services/api/client';
import { ENDPOINTS } from '@/services/api/endpoints';
import { socketClient } from '@/services/socket/socket.client';

import type { ChatAck, ChatHistoryPage, ServerChatMessage } from '../types/chat.types';

interface ApiEnvelope<T> {
  message: string;
  data: T;
}

export const CHAT_PAGE_SIZE = 30;
export const MAX_MESSAGE_LENGTH = 4000;

/** Dates may arrive as Date-serialised strings or numbers; keep them as ISO strings. */
const normalise = (m: ServerChatMessage): ServerChatMessage => ({
  ...m,
  createdAt: new Date(m.createdAt).toISOString(),
});

/** GET /request/{id}/chat/history — oldest first. `before` pages further back. */
async function getHistory(
  requestId: string,
  opts: { before?: string | null; limit?: number } = {},
): Promise<ChatHistoryPage> {
  const { data } = await apiClient.get<ApiEnvelope<ChatHistoryPage>>(
    ENDPOINTS.chat.history(requestId),
    {
      params: {
        limit: opts.limit ?? CHAT_PAGE_SIZE,
        ...(opts.before ? { before: opts.before } : {}),
      },
    },
  );
  return { ...data.data, messages: data.data.messages.map(normalise) };
}

/**
 * POST /request/{id}/chat/messages. Sent over REST (not the socket) so it gets the
 * token refresh and a clear error; the server still broadcasts it to the room.
 */
async function sendMessage(requestId: string, body: string): Promise<ServerChatMessage> {
  const { data } = await apiClient.post<ApiEnvelope<ServerChatMessage>>(
    ENDPOINTS.chat.send(requestId),
    { body },
  );
  return normalise(data.data);
}

/**
 * Ask the server to put this socket in the request's room, so live messages arrive.
 * The server already does this on connect / accept; this covers the gaps.
 * Never send "chat:leave": for a volunteer it is permanent.
 */
function joinRoom(requestId: string) {
  return socketClient.emitWithAck<ChatAck<{ requestId: string }>>(SOCKET_EVENTS.chatJoin, {
    requestId,
  });
}

export const chatService = { getHistory, sendMessage, joinRoom, normalise };
