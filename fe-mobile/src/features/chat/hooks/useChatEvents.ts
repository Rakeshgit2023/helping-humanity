import { useEffect } from 'react';

import { SOCKET_EVENTS } from '@/constants/config';
import { socketClient } from '@/services/socket/socket.client';
import { useAuthStore } from '@/store/authStore';

import { useChatStore, type TypingEvent } from '../store/chatStore';
import type { ServerChatMessage } from '../types/chat.types';

/**
 * Routes realtime chat events into the chat store, for every request chat the user is in
 * (the server auto-joins the socket to them). Mounted once in the protected layout, so
 * messages and unread counts keep coming while the chat screen is closed.
 */
export function useChatEvents() {
  const status = useAuthStore((s) => s.status);

  useEffect(() => {
    if (status !== 'authenticated') return;
    const chat = useChatStore.getState();

    const offs = [
      socketClient.on<ServerChatMessage>(SOCKET_EVENTS.chatMessage, (m) => {
        if (m?.id && m.requestId) chat.receive(m);
      }),
      socketClient.on<{ requestId: string }>(SOCKET_EVENTS.chatClosed, (e) => {
        if (e?.requestId) chat.markClosed(e.requestId);
      }),
      socketClient.on<TypingEvent>(SOCKET_EVENTS.chatTyping, (e) => {
        if (e?.requestId && e.userId) chat.setTyping(e);
      }),
      socketClient.on<{ message?: string }>(SOCKET_EVENTS.chatError, (e) => {
        if (__DEV__) console.warn('[chat] server error:', e?.message);
      }),
    ];

    return () => {
      offs.forEach((off) => off());
      // Logged out: no messages from this session may show in the next one.
      useChatStore.getState().reset();
    };
  }, [status]);
}
