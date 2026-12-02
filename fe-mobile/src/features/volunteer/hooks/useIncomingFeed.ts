import { useEffect } from 'react';

import { onResync } from '@/services/socket/onResync';
import { useAuthStore } from '@/store/authStore';

import { useVolunteerStore } from '../store/volunteerStore';

/**
 * Volunteer data. Realtime events (request:new / closed / cancelled / confirmed,
 * see useRequestEvents) do the live updates. This hook only loads state ONCE:
 * - on sign-in: restore an accepted job (the app may have been restarted mid-job);
 * - now, and after every socket reconnect / return to foreground, catch up on
 *   anything missed: the open job's status, or the list of pending requests.
 * No polling.
 */
export function useIncomingFeed() {
  const status = useAuthStore((s) => s.status);
  const isVolunteer = useAuthStore((s) => s.user?.role === 'volunteer');
  const available = useVolunteerStore((s) => s.available);
  const feedUnavailable = useVolunteerStore((s) => s.feedUnavailable);
  const hasActiveJob = useVolunteerStore(
    (s) => s.job?.status === 'accepted' || s.job?.status === 'in_progress',
  );
  const signedInVolunteer = status === 'authenticated' && isVolunteer;

  // Once per sign-in.
  useEffect(() => {
    if (signedInVolunteer) useVolunteerStore.getState().restoreJob();
  }, [signedInVolunteer]);

  useEffect(() => {
    if (!signedInVolunteer) return;
    const store = useVolunteerStore.getState;
    let catchUp: (() => void) | null = null;
    if (hasActiveJob) catchUp = () => store().refreshJob();
    else if (available && !feedUnavailable) catchUp = () => store().sync();
    if (!catchUp) return;
    catchUp();
    return onResync(catchUp);
  }, [signedInVolunteer, available, hasActiveJob, feedUnavailable]);
}
