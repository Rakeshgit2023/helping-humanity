import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useAuthStore } from '@/store/authStore';

import { useVolunteerStore } from '../store/volunteerStore';

const POLL_MS = 10_000;

/**
 * Keeps the volunteer's "requests near you" list fresh: syncs now, every 10s while
 * the app is open, and whenever it comes back to the foreground. Socket events still
 * add requests instantly; this catches anything missed.
 */
export function useIncomingFeed() {
  const status = useAuthStore((s) => s.status);
  const role = useAuthStore((s) => s.user?.role);
  const available = useVolunteerStore((s) => s.available);
  const feedUnavailable = useVolunteerStore((s) => s.feedUnavailable);
  const hasActiveJob = useVolunteerStore(
    (s) => s.job?.status === 'accepted' || s.job?.status === 'in_progress',
  );

  useEffect(() => {
    if (status !== 'authenticated' || role !== 'volunteer' || !available || hasActiveJob) return;
    if (feedUnavailable) return; // backend has no GET /request/incoming yet

    const sync = () => useVolunteerStore.getState().sync();
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      sync();
      timer ??= setInterval(sync, POLL_MS);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };

    if (AppState.currentState === 'active') start();
    const sub = AppState.addEventListener('change', (s) => (s === 'active' ? start() : stop()));
    return () => {
      stop();
      sub.remove();
    };
  }, [status, role, available, hasActiveJob, feedUnavailable]);
}
