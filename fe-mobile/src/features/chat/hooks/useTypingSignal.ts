import { useCallback, useEffect, useRef } from 'react';

import { SOCKET_EVENTS } from '@/constants/config';
import { socketClient } from '@/services/socket/socket.client';

/** While typing, re-announce at most this often (the receiver expires it after 6 s). */
const REPEAT_MS = 2500;
/** No keystroke for this long → "stopped typing". */
const IDLE_MS = 3500;

/**
 * Tells the others in the chat when we start / stop typing. Call the returned
 * function with true on every keystroke and false when the text is sent or cleared.
 * Cheap: at most one event every 2.5 s while typing.
 */
export function useTypingSignal(requestId: string, enabled: boolean) {
  const typing = useRef(false);
  const lastSent = useRef(0);
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null);

  const emit = useCallback(
    (value: boolean) => {
      socketClient.emit(SOCKET_EVENTS.chatTyping, { requestId, typing: value });
      typing.current = value;
      lastSent.current = value ? Date.now() : 0;
    },
    [requestId],
  );

  const stop = useCallback(() => {
    if (idle.current) clearTimeout(idle.current);
    idle.current = null;
    if (typing.current) emit(false);
  }, [emit]);

  const signal = useCallback(
    (active: boolean) => {
      if (!enabled || !active) return stop();
      if (!typing.current || Date.now() - lastSent.current > REPEAT_MS) emit(true);
      if (idle.current) clearTimeout(idle.current);
      idle.current = setTimeout(stop, IDLE_MS);
    },
    [enabled, emit, stop],
  );

  // Leaving the screen / chat closing: make sure the other side doesn't keep seeing "typing…".
  useEffect(() => {
    if (!enabled) stop();
    return stop;
  }, [enabled, stop]);

  return signal;
}
