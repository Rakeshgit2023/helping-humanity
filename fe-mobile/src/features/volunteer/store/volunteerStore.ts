import { isAxiosError } from 'axios';
import { create } from 'zustand';

import { getCurrentCoords } from '@/features/location/services/getCurrentCoords';
import type { CancelReason } from '@/features/request/constants/cancelReasons';
import { requestService } from '@/features/request/services/request.service';
import type { RequestSummary } from '@/features/request/types/events.types';
import { toAppError } from '@/utils/errorHandler';

import { requesterName } from '../utils/summary';

export type JobStatus = 'accepted' | 'in_progress' | 'completed' | 'cancelled';
type Action = 'accept' | 'decline' | 'start' | 'complete' | 'dropOut';

export interface VolunteerJob {
  request: RequestSummary;
  status: JobStatus;
  /** Accepted, but other slots are still open — the server won't allow Start yet. */
  waitingForOthers: boolean;
}

interface VolunteerState {
  /** Offline = no location sharing and no new request cards. */
  available: boolean;
  /** Requests broadcast to this volunteer that they haven't answered. Newest first. */
  incoming: RequestSummary[];
  job: VolunteerJob | null;
  /** Which action is in flight, and for which request. */
  busy: { action: Action; requestId: string } | null;
  error: string | null;
  /** One-off message for the volunteer (e.g. "requester cancelled"). */
  notice: string | null;
  /** Request shown in the pop-up right now (null = closed). */
  popupId: string | null;
  /** Requests the pop-up already showed, so each one only pops once. */
  poppedIds: string[];
  /** A GET /request/incoming call is in flight. */
  syncing: boolean;
  lastSyncedAt: number | null;
  /** The server has no GET /request/incoming yet (404) — stop polling it. */
  feedUnavailable: boolean;

  setAvailable: (available: boolean) => void;
  /** Refresh the incoming list from the server (source of truth). */
  sync: () => Promise<void>;
  /** After an app restart: rebuild the accepted job from the server, if there is one. */
  restoreJob: () => Promise<void>;
  /** While a job is open: pick up confirmed / cancelled / completed from the server. */
  refreshJob: () => Promise<void>;
  openPopup: (requestId: string) => void;
  closePopup: () => void;
  accept: (requestId: string) => Promise<boolean>;
  decline: (requestId: string) => Promise<void>;
  start: () => Promise<void>;
  complete: () => Promise<void>;
  dropOut: (reason?: CancelReason) => Promise<boolean>;
  clearJob: () => void;
  clearMessages: () => void;
  reset: () => void;

  // Realtime events (see useRequestEvents)
  onNew: (summary: RequestSummary) => void;
  onClosed: (requestId: string) => void;
  onCancelled: (requestId: string) => void;
  onConfirmed: (requestId: string) => void;
}

const initial = {
  available: true,
  incoming: [] as RequestSummary[],
  job: null as VolunteerJob | null,
  busy: null as VolunteerState['busy'],
  error: null as string | null,
  notice: null as string | null,
  popupId: null as string | null,
  poppedIds: [] as string[],
  syncing: false,
  lastSyncedAt: null as number | null,
  feedUnavailable: false,
};

const isActive = (job: VolunteerJob | null) =>
  !!job && (job.status === 'accepted' || job.status === 'in_progress');

export const useVolunteerStore = create<VolunteerState>((set, get) => {
  /** Runs an API call with busy/error handling. Returns true on success. */
  async function run(action: Action, requestId: string, fn: () => Promise<void>) {
    set({ busy: { action, requestId }, error: null });
    try {
      await fn();
      set({ busy: null });
      return true;
    } catch (error) {
      set({ busy: null, error: toAppError(error).message });
      return false;
    }
  }

  const dropIncoming = (requestId: string) =>
    set((s) => ({
      incoming: s.incoming.filter((r) => r.id !== requestId),
      popupId: s.popupId === requestId ? null : s.popupId,
    }));

  /** Pops the newest request the volunteer hasn't been shown yet. */
  const popNewest = (list: RequestSummary[]) => {
    const { popupId, poppedIds } = get();
    if (popupId) return; // don't replace one they're looking at
    const fresh = list.find((r) => !poppedIds.includes(r.id));
    if (fresh) set({ popupId: fresh.id, poppedIds: [...poppedIds, fresh.id] });
  };

  return {
    ...initial,

    setAvailable: (available) =>
      set(available ? { available } : { available, incoming: [], popupId: null }),

    sync: async () => {
      const { available, job, syncing, feedUnavailable } = get();
      if (!available || isActive(job) || syncing || feedUnavailable) return;
      set({ syncing: true });
      try {
        const list = await requestService.listIncoming();
        // Re-check: they may have gone offline or accepted something meanwhile.
        if (!get().available || isActive(get().job)) return set({ syncing: false });
        const popupId = get().popupId;
        set({
          incoming: list,
          syncing: false,
          lastSyncedAt: Date.now(),
          // Close the pop-up if that request was taken / cancelled / expired.
          popupId: popupId && list.some((r) => r.id === popupId) ? popupId : null,
        });
        popNewest(list);
      } catch (error) {
        // 404: this backend doesn't have the endpoint yet — stop asking.
        // Anything else (offline, server asleep): keep what we have, next poll retries.
        const missing = isAxiosError(error) && error.response?.status === 404;
        set({ syncing: false, ...(missing && { feedUnavailable: true }) });
      }
    },

    restoreJob: async () => {
      if (get().job) return;
      try {
        const all = await requestService.listMyBroadcasts('all');
        const mine = all.find(
          (b) =>
            b.broadcastStatus === 'accepted' &&
            ['broadcasted', 'accepted', 'in_progress'].includes(b.requestStatus),
        );
        if (!mine || get().job) return;
        const detail = await requestService.getDetail(mine.requestId);
        if (!detail.myAssignment || get().job) return; // dropped out / not assigned any more
        set({
          job: {
            request: requestService.broadcastToSummary(mine, detail.photos),
            status: detail.myAssignment.inProgressAt ? 'in_progress' : 'accepted',
            waitingForOthers: detail.status === 'broadcasted',
          },
          incoming: [],
          popupId: null,
        });
      } catch {
        // Nothing to restore, or offline — the volunteer simply sees the normal home.
      }
    },

    refreshJob: async () => {
      const { job } = get();
      if (!job || !isActive(job)) return;
      try {
        const d = await requestService.getDetail(job.request.id);
        const current = get().job;
        if (!current || current.request.id !== job.request.id || !isActive(current)) return;
        const who = requesterName(current.request);

        if (d.status === 'cancelled' || d.status === 'expired' || !d.myAssignment) {
          set({
            job: { ...current, status: 'cancelled' },
            notice:
              d.status === 'expired'
                ? 'This request expired.'
                : d.myAssignment
                  ? `${who} cancelled this request.`
                  : 'You are no longer assigned to this request.',
          });
        } else if (d.status === 'completed') {
          set({ job: { ...current, status: 'completed' } });
        } else {
          set({
            job: {
              ...current,
              status: d.myAssignment.inProgressAt ? 'in_progress' : 'accepted',
              // still collecting volunteers → the server won't allow Start yet
              waitingForOthers: d.status === 'broadcasted',
            },
          });
        }
      } catch (error) {
        // 404: the request is gone or no longer visible to us.
        if (isAxiosError(error) && error.response?.status === 404) {
          set({ job: { ...job, status: 'cancelled' }, notice: 'This request is no longer available.' });
        }
      }
    },

    openPopup: (requestId) => set({ popupId: requestId }),
    closePopup: () => set({ popupId: null }),

    accept: async (requestId) => {
      const request = get().incoming.find((r) => r.id === requestId);
      if (!request) return false;
      const ok = await run('accept', requestId, async () => {
        const coords = await getCurrentCoords();
        if (!coords) throw new Error('Turn on location to accept this request.');
        const result = await requestService.accept(requestId, coords);
        // One active job at a time: the server stops sending others while we're busy.
        set({
          incoming: [],
          popupId: null,
          job: { request, status: 'accepted', waitingForOthers: !result.isFull },
        });
      });
      // Slots filled / expired / out of range: the card is no longer actionable.
      if (!ok) dropIncoming(requestId);
      return ok;
    },

    decline: async (requestId) => {
      await run('decline', requestId, async () => {
        await requestService.decline(requestId);
      });
      dropIncoming(requestId); // gone either way — a failed decline means it's already closed
    },

    start: async () => {
      const { job } = get();
      if (!job) return;
      await run('start', job.request.id, async () => {
        await requestService.start(job.request.id);
        set({ job: { ...job, status: 'in_progress', waitingForOthers: false } });
      });
    },

    complete: async () => {
      const { job } = get();
      if (!job) return;
      await run('complete', job.request.id, async () => {
        await requestService.complete(job.request.id);
        set({ job: { ...job, status: 'completed' } });
      });
    },

    dropOut: async (reason) => {
      const { job } = get();
      if (!job) return false;
      return run('dropOut', job.request.id, async () => {
        await requestService.decline(job.request.id, reason);
        set({ job: null });
      });
    },

    clearJob: () => set({ job: null, error: null }),
    clearMessages: () => set({ error: null, notice: null }),
    reset: () => set(initial),

    onNew: (summary) => {
      const { available, job, incoming } = get();
      if (!available || isActive(job)) return;
      const next = [summary, ...incoming.filter((r) => r.id !== summary.id)];
      set({ incoming: next });
      popNewest(next);
    },

    onClosed: (requestId) => dropIncoming(requestId),

    onCancelled: (requestId) => {
      dropIncoming(requestId);
      const { job } = get();
      if (job?.request.id === requestId && isActive(job)) {
        set({
          job: { ...job, status: 'cancelled' },
          notice: `${requesterName(job.request)} cancelled this request.`,
        });
      }
    },

    onConfirmed: (requestId) => {
      const { job } = get();
      if (job?.request.id === requestId) set({ job: { ...job, waitingForOthers: false } });
    },
  };
});
