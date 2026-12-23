import { useEffect } from 'react';

import { onResync } from '@/services/socket/onResync';

import { chatService } from '../services/chat.service';
import { useChatStore } from '../store/chatStore';
import type { ChatRoom } from '../types/chat.types';

const EMPTY: ChatRoom = {
  messages: [],
  status: 'idle',
  error: null,
  hasMore: false,
  nextBefore: null,
  loadingOlder: false,
  closed: false,
  unread: 0,
};

/** Joins the socket room, so live messages reach us. A closed chat can't be joined. */
async function join(requestId: string) {
  if (useChatStore.getState().rooms[requestId]?.closed) return;
  const ack = await chatService.joinRoom(requestId);
  if (ack && !ack.success && /closed|left this chat|only the requester/i.test(ack.message ?? '')) {
    useChatStore.getState().markClosed(requestId);
  }
}

/**
 * Everything an open chat screen needs: loads history, keeps the socket in the room,
 * catches up after a reconnect / coming back to the foreground, and clears unread.
 */
export function useChatRoom(requestId: string) {
  const room = useChatStore((s) => s.rooms[requestId] ?? EMPTY);

  useEffect(() => {
    if (!requestId) return;
    const store = useChatStore.getState();
    store.setActive(requestId);
    void store.loadLatest(requestId);
    void join(requestId);

    // Missed messages while offline / in the background: one catch-up fetch, no polling.
    const off = onResync(() => {
      void useChatStore.getState().loadLatest(requestId, { silent: true });
      // On "connect" the socket may not be marked connected for a tick.
      setTimeout(() => void join(requestId), 300);
    });

    return () => {
      off();
      if (useChatStore.getState().activeRoomId === requestId) {
        useChatStore.getState().setActive(null);
      }
    };
  }, [requestId]);

  return {
    room,
    send: (body: string) => useChatStore.getState().send(requestId, body),
    retry: (clientId: string) => useChatStore.getState().retry(requestId, clientId),
    discard: (clientId: string) => useChatStore.getState().discard(requestId, clientId),
    loadOlder: () => useChatStore.getState().loadOlder(requestId),
    reload: () => useChatStore.getState().loadLatest(requestId),
  };
}
