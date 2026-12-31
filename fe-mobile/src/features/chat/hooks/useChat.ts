import { useCallback, useEffect, useRef, useState } from 'react';

import { onResync } from '@/services/socket/onResync';
import { socketClient } from '@/services/socket/socket.client';
import { useAuthStore } from '@/store/authStore';
import { toAppError } from '@/utils/errorHandler';

import { chatService } from '../services/chat.service';
import type { ChatAck, ChatItem, ChatMessage, ChatReplyPreview } from '../types/chat.types';

const asItem = (m: ChatMessage): ChatItem => ({ ...m, status: 'sent' });

/** Newest first (what the inverted list wants), one entry per server id. */
function mergeNewestFirst(current: ChatItem[], incoming: ChatMessage[]) {
  const byId = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, asItem(m));
  return [...byId.values()].sort((a, b) => {
    // Unsent messages always sit at the bottom, in the order they were typed.
    if (a.status !== 'sent' || b.status !== 'sent') {
      if (a.status === 'sent') return 1;
      if (b.status === 'sent') return -1;
    }
    return Date.parse(b.createdAt) - Date.parse(a.createdAt) || (b.id > a.id ? 1 : -1);
  });
}

let localSeq = 0;

/** While typing, say so again this often (receivers forget a typist after ~6 s of silence). */
const TYPING_REPEAT_MS = 2500;
/** No keystroke for this long = stopped typing. */
const TYPING_IDLE_MS = 3500;

/**
 * One request's chat: history, live messages and sending.
 * Messages go over the socket (ack = saved); if the socket is down, over REST.
 */
export function useChat(requestId: string) {
  const me = useAuthStore((s) => s.user);
  const [items, setItems] = useState<ChatItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);
  const cursor = useRef<string | null>(null);
  const hasMore = useRef(false);
  const loadedOnce = useRef(false);
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const loadLatest = useCallback(
    () =>
      chatService.history(requestId).then(
        (page) => {
          setItems((cur) => mergeNewestFirst(cur, page.messages));
          if (page.closed) setClosed(true);
          // Only set the cursor on the first load: later refreshes must not drop older pages.
          if (!loadedOnce.current) {
            loadedOnce.current = true;
            cursor.current = page.nextBefore;
            hasMore.current = page.hasMore;
          }
          setError(null);
          setLoading(false);
        },
        (e: unknown) => {
          setError(toAppError(e).message);
          setLoading(false);
        },
      ),
    [requestId],
  );

  const loadOlder = useCallback(async () => {
    if (!hasMore.current || !cursor.current || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const page = await chatService.history(requestId, cursor.current);
      cursor.current = page.nextBefore;
      hasMore.current = page.hasMore;
      setItems((cur) => mergeNewestFirst(cur, page.messages));
    } catch {
      // Scrolling up again retries.
    } finally {
      setLoadingOlder(false);
    }
  }, [requestId, loadingOlder]);

  useEffect(() => {
    // The server puts us in the room on accept / connect; this makes sure of it. A chat
    // whose request is over refuses the join: that's our "closed" signal too.
    const join = () =>
      void socketClient.emitWithAck<ChatAck<unknown>>('chat:join', { requestId }).then((ack) => {
        if (ack && !ack.success && /closed/i.test(ack.message ?? '')) setClosed(true);
      });
    loadLatest();
    join();

    const offMessage = socketClient.on<ChatMessage>('chat:message', (m) => {
      if (m.requestId === requestId) setItems((cur) => mergeNewestFirst(cur, [m]));
    });
    const offClosed = socketClient.on<{ requestId: string }>('chat:closed', (e) => {
      if (e.requestId === requestId) setClosed(true);
    });
    // Missed messages while offline / in the background: catch up once.
    const offResync = onResync(() => {
      join();
      loadLatest();
    });
    return () => {
      offMessage();
      offClosed();
      offResync();
    };
  }, [requestId, loadLatest]);

  // --- "is typing…" (ours, to the others) ---
  const typingSentAt = useRef(0);
  const typingIdle = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopTyping = useCallback(() => {
    if (typingIdle.current) clearTimeout(typingIdle.current);
    typingIdle.current = null;
    if (!typingSentAt.current) return;
    typingSentAt.current = 0;
    socketClient.emit('chat:typing', { requestId, typing: false });
  }, [requestId]);

  /** Call on every change of the text box: true while there's text, false when it's cleared. */
  const setTyping = useCallback(
    (active: boolean) => {
      if (!active) return stopTyping();
      const now = Date.now();
      if (now - typingSentAt.current > TYPING_REPEAT_MS) {
        typingSentAt.current = now;
        socketClient.emit('chat:typing', { requestId, typing: true });
      }
      if (typingIdle.current) clearTimeout(typingIdle.current);
      typingIdle.current = setTimeout(stopTyping, TYPING_IDLE_MS);
    },
    [requestId, stopTyping],
  );

  // Leaving the chat mid-sentence: tell the others we stopped.
  useEffect(() => stopTyping, [stopTyping]);

  const deliver = useCallback(
    async (localId: string, body: string, replyTo: ChatReplyPreview | null) => {
      const replyToMessageId = replyTo?.id ?? null;
      let saved: ChatMessage | null = null;
      let failure: string | null = null;

      const ack = await socketClient.emitWithAck<ChatAck<ChatMessage>>('chat:message', {
        requestId,
        body,
        replyToMessageId,
      });
      if (ack?.success && ack.data) saved = ack.data;
      else if (ack && !ack.success) failure = ack.message ?? 'Message not sent';
      else {
        try {
          saved = await chatService.send(requestId, body, replyToMessageId);
        } catch (e) {
          failure = toAppError(e).message;
        }
      }

      setItems((cur) => {
        if (!saved) {
          return cur.map((m) => (m.localId === localId ? { ...m, status: 'failed' as const } : m));
        }
        // The broadcast may have arrived before the ack: drop the local copy either way.
        return mergeNewestFirst(
          cur.filter((m) => m.localId !== localId),
          [saved],
        );
      });
      if (failure && /closed/i.test(failure)) setClosed(true);
      return !failure;
    },
    [requestId],
  );

  const send = useCallback(
    (text: string, replyTo: ChatReplyPreview | null) => {
      const body = text.trim();
      if (!body || !me) return;
      stopTyping();
      const localId = `local-${Date.now()}-${++localSeq}`;
      const pending: ChatItem = {
        id: localId,
        localId,
        requestId,
        senderId: me.id,
        senderFirstName: me.firstName,
        senderLastName: me.lastName,
        body,
        replyToMessageId: replyTo?.id ?? null,
        replyTo,
        createdAt: new Date().toISOString(),
        status: 'sending',
      };
      setItems((cur) => [pending, ...cur]);
      deliver(localId, body, replyTo);
    },
    [deliver, me, requestId, stopTyping],
  );

  const retry = useCallback(
    (localId: string) => {
      const target = itemsRef.current.find((m) => m.localId === localId);
      if (!target || target.status !== 'failed') return;
      setItems((cur) =>
        cur.map((m) => (m.localId === localId ? { ...m, status: 'sending' as const } : m)),
      );
      deliver(localId, target.body, target.replyTo);
    },
    [deliver],
  );

  return {
    myId: me?.id ?? null,
    items,
    loading,
    loadingOlder,
    error,
    closed,
    send,
    retry,
    setTyping,
    loadOlder,
    reload: loadLatest,
  };
}
