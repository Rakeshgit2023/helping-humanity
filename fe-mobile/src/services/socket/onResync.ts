import { AppState } from 'react-native';

import { socketClient } from './socket.client';

/**
 * Calls `cb` whenever the app may have missed realtime events: the socket
 * (re)connects, or the app comes back to the foreground. Used for a one-time
 * catch-up via the REST API — this is not polling.
 * Returns an unsubscribe function.
 */
export function onResync(cb: () => void): () => void {
  const offConnect = socketClient.on('connect', cb);
  let last = AppState.currentState;
  const sub = AppState.addEventListener('change', (next) => {
    if (next === 'active' && last !== 'active') cb();
    last = next;
  });
  return () => {
    offConnect();
    sub.remove();
  };
}
