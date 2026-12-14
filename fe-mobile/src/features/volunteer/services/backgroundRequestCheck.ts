import { AppState } from 'react-native';

import { requestService } from '@/features/request/services/request.service';

import { ensureRequestChannel, notifyNewRequest } from './requestAlert';

/** Don't hit the server more often than this, however often the OS wakes the task. */
const MIN_GAP_MS = 20_000;
let lastCheck = 0;
let running = false;

/**
 * Runs from the volunteer's background location task (every ~30s, also after the app
 * is swiped away). Looks for requests sent to this volunteer that they haven't answered
 * and shows a loud notification for each new one. With the app open, the socket +
 * pop-up already handle it, so this does nothing.
 */
export async function checkForNewRequests(): Promise<void> {
  if (AppState.currentState === 'active') return;
  const now = Date.now();
  if (running || now - lastCheck < MIN_GAP_MS) return;
  running = true;
  lastCheck = now;
  try {
    const pending = await requestService.listMyBroadcasts('pending');
    const open = pending.filter((b) => b.requestStatus === 'broadcasted');
    if (open.length === 0) return;
    await ensureRequestChannel();
    // Oldest first, so the newest ends up on top of the notification shade.
    for (const b of [...open].reverse()) {
      await notifyNewRequest({
        id: b.requestId,
        title: b.title,
        address: b.address,
        distanceKm: b.distanceKm,
      });
    }
  } catch (err) {
    console.warn('[bg-requests] check failed:', err instanceof Error ? err.message : err);
  } finally {
    running = false;
  }
}
