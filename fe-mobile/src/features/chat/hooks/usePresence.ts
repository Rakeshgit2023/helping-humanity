import { useEffect, useState } from 'react';

import { onResync } from '@/services/socket/onResync';
import { socketClient } from '@/services/socket/socket.client';

import type { ChatAck } from '../types/chat.types';

interface PresenceEvent {
  requestId: string;
  userId: string;
  online: boolean;
}

const NOBODY: string[] = [];

/**
 * Who else in this request's chat has the app open right now (user ids).
 * Asks once on open / reconnect, then follows the server's live "chat:presence" events.
 */
export function usePresence(requestId: string): string[] {
  const [online, setOnline] = useState<string[]>(NOBODY);

  useEffect(() => {
    let alive = true;
    const ask = async () => {
      // Join first: right after a reconnect the server may not have put us back in the room yet.
      await socketClient.emitWithAck('chat:join', { requestId });
      const ack = await socketClient.emitWithAck<ChatAck<{ online: string[] }>>('chat:presence', { requestId });
      if (alive && ack?.success && ack.data) setOnline(ack.data.online);
    };
    void ask();

    const offPresence = socketClient.on<PresenceEvent>('chat:presence', (e) => {
      if (e.requestId !== requestId) return;
      setOnline((cur) => {
        const has = cur.includes(e.userId);
        if (e.online === has) return cur;
        return e.online ? [...cur, e.userId] : cur.filter((id) => id !== e.userId);
      });
    });
    // Our own connection dropped: we can't know who's online until we're back.
    const offDisconnect = socketClient.on('disconnect', () => setOnline(NOBODY));
    const offResync = onResync(() => void ask());
    return () => {
      alive = false;
      offPresence();
      offDisconnect();
      offResync();
    };
  }, [requestId]);

  return online;
}
