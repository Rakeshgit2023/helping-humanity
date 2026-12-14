import { useEffect } from 'react';

import { onResync } from '@/services/socket/onResync';

import { useRequestStore } from '../store/requestStore';

/** How often the radar re-reads the nearby list while waiting for volunteers. */
const VOLUNTEER_REFRESH_MS = 8000;

/**
 * Requester: status changes arrive over the socket (request:accepted / started /
 * completed / volunteer_left). This only catches up ONCE after a reconnect or when
 * the app returns to the foreground, in case an event was missed meanwhile. No polling.
 */
export function useRequestStatusPoll() {
  const id = useRequestStore((s) => s.request?.id);
  const live = useRequestStore(
    (s) =>
      s.request?.status === 'broadcasted' ||
      s.request?.status === 'accepted' ||
      s.request?.status === 'in_progress',
  );

  useEffect(() => {
    if (!id || !live) return;
    return onResync(() => useRequestStore.getState().refreshStatus());
  }, [id, live]);

  // The server sends the requester no event when a volunteer declines without accepting,
  // but GET /request/:id/volunteers leaves declined volunteers out. So while searching,
  // re-read it quietly: declined volunteers drop off the map and list, and anyone newly
  // in range gets alerted. Stops as soon as the request leaves "broadcasted".
  const searching = useRequestStore(
    (s) => s.request?.status === 'broadcasted' && !!s.request.searchStartedAt,
  );

  useEffect(() => {
    if (!id || !searching) return;
    const timer = setInterval(() => {
      void useRequestStore.getState().searchNow({ silent: true });
    }, VOLUNTEER_REFRESH_MS);
    return () => clearInterval(timer);
  }, [id, searching]);
}
