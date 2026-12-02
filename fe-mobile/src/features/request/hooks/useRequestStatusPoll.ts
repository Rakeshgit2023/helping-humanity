import { useEffect } from 'react';

import { onResync } from '@/services/socket/onResync';

import { useRequestStore } from '../store/requestStore';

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
}
