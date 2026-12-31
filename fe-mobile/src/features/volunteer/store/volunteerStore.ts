import { isAxiosError } from 'axios';
import { create } from 'zustand';

import { SOCKET_EVENTS, STORAGE_KEYS } from '@/constants/config';
import { getCurrentCoords } from '@/features/location/services/getCurrentCoords';
import type { CancelReason } from '@/features/request/constants/cancelReasons';
import { requestService } from '@/features/request/services/request.service';
import type { RequestSummary } from '@/features/request/types/events.types';
import { socketClient } from '@/services/socket/socket.client';
import { secureStorage } from '@/services/storage/secureStorage';
import { toAppError } from '@/utils/errorHandler';

import { requesterName } from '../utils/summary';

export type JobStatus = 'accepted' | 'in_progress' | 'completed';
type Action = 'accept' | 'decline' | 'start' | 'complete' | 'dropOut';

export interface VolunteerJob {
  request: RequestSummary;
  status: JobStatus;
  /** Accepted, but other slots are still open — the server won't allow Start yet. */
  waitingForOthers: boolean;
}

/** The volunteer's open job ended without them (requester cancelled, expired, removed). */
export interface EndedJob {
  kind: 'cancelled' | 'expired' | 'removed';
  /** Who cancelled — requester's first name, or "The requester". */
  who: string;
  title: string;
  /** First 8 chars of the id, upper-case — same "#ID" the requester sees. */
  shortId: string;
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
  /** One-off message for the volunteer. */
  notice: string | null;
  /** Request shown in the pop-up right now (null = closed). */
  popupId: string | null;
  /** The pop-up was opened by a socket "request:new" → ring. False when the volunteer tapped a card. */
  popupLive: boolean;
  /**
   * Requests that arrived over the socket ("request:new") and still have to pop up,
   * newest first. ONLY these ring — the list loaded on app start, on going available
   * again, on reconnect or on pull-to-refresh never pops.
   */
  liveQueue: string[];
  /** Shown as a pop-up when the open job was cancelled / expired under the volunteer. */
  endedJob: EndedJob | null;
  /** A GET /request/my-broadcasts call is in flight. */
  syncing: boolean;
  lastSyncedAt: number | null;
  /** The server has no broadcast list endpoint (404) — stop asking. */
  feedUnavailable: boolean;

  setAvailable: (available: boolean) => void;
  /** Refresh the incoming list from the server (source of truth). Never pops anything by itself. */
  sync: () => Promise<void>;
  /** After an app restart: rebuild the accepted job from the server, if there is one. */
  restoreJob: () => Promise<void>;
  /** While a job is open: pick up confirmed / cancelled / completed from the server. */
  refreshJob: () => Promise<void>;
  openPopup: (requestId: string) => void;
  closePopup: () => void;
  accept: (requestId: string) => Promise<boolean>;
  decline: (requestId: string) => Promise<void>;
  /** True when it went through (false: see `error`). */
  start: () => Promise<boolean>;
  complete: () => Promise<boolean>;
  dropOut: (reason?: CancelReason) => Promise<boolean>;
  clearJob: () => void;
  /**
   * Jobs the volunteer said "I've arrived" on. The server doesn't store arrival (live
   * only), so it's kept on the phone and re-announced when the requester asks.
   */
  arrivedIds: string[];
  /** "I've arrived": tell the requester live, and remember it on this phone. */
  markArrived: () => void;
  /** Say "arrived" again (requester's app reopened / reconnected). */
  reannounceArrival: (requestId: string) => void;
  clearMessages: () => void;
  dismissEndedJob: () => void;
  reset: () => void;

  // Realtime events (see useRequestEvents)
  /** "request:new" with only an id: queue its pop-up and load the broadcast list. */
  onNewId: (requestId: string) => void;
  /** "request:new" with the whole request. */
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
  popupLive: false,
  liveQueue: [] as string[],
  endedJob: null as EndedJob | null,
  syncing: false,
  lastSyncedAt: null as number | null,
  feedUnavailable: false,
};

const isActive = (job: VolunteerJob | null) =>
  !!job && (job.status === 'accepted' || job.status === 'in_progress');

const timeOf = (r: RequestSummary) => Date.parse(r.notifiedAt ?? r.createdAt) || 0;

/** Latest first: when this volunteer was alerted, else when the request was raised. */
const newestFirst = (list: RequestSummary[]) => [...list].sort((a, b) => timeOf(b) - timeOf(a));

/**
 * The broadcast list has no requester name / category id. If the socket already
 * gave us the full request, keep those fields when the list replaces it.
 */
function mergeKnown(fresh: RequestSummary[], known: RequestSummary[]) {
  const byId = new Map(known.map((r) => [r.id, r]));
  return fresh.map((r) => {
    const k = byId.get(r.id);
    if (!k) return r;
    return {
      ...r,
      requesterId: r.requesterId ?? k.requesterId,
      requesterFirstName: r.requesterFirstName ?? k.requesterFirstName,
      categoryId: r.categoryId || k.categoryId,
      categoryName: k.categoryName || r.categoryName,
      photos: r.photos.length ? r.photos : k.photos,
      distanceKm: r.distanceKm ?? k.distanceKm,
    };
  });
}

const endedJobFrom = (job: VolunteerJob, kind: EndedJob['kind']): EndedJob => ({
  kind,
  who: requesterName(job.request),
  title: job.request.title,
  shortId: job.request.id.slice(0, 8).toUpperCase(),
});

export const useVolunteerStore = create<VolunteerState>((set, get) => {
  /** A socket event came in while a sync was running — run one more when it ends. */
  let syncAgain = false;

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

  /**
   * If no pop-up is open, show the newest socket-delivered request that is already
   * in the list. Queued ids not in the list yet stay queued (a sync may still bring
   * them); sync() prunes the ones that are really gone.
   */
  const showNextPopup = () => {
    const { popupId, liveQueue, incoming } = get();
    const open = new Set(incoming.map((r) => r.id));
    if (popupId && open.has(popupId)) return; // don't replace one they're looking at
    const next = liveQueue.find((id) => open.has(id));
    set({
      popupId: next ?? null,
      popupLive: !!next,
      liveQueue: next ? liveQueue.filter((id) => id !== next) : liveQueue,
    });
  };

  const dropIncoming = (requestId: string) => {
    set((s) => ({
      incoming: s.incoming.filter((r) => r.id !== requestId),
      liveQueue: s.liveQueue.filter((id) => id !== requestId),
      popupId: s.popupId === requestId ? null : s.popupId,
    }));
    showNextPopup();
  };

  /** Job ended without the volunteer: no "cancelled" card — clear it and pop a message. */
  const endJob = (job: VolunteerJob, kind: EndedJob['kind']) =>
    set({ job: null, endedJob: endedJobFrom(job, kind), notice: null, busy: null });

  const canReceive = () => get().available && !isActive(get().job);

  return {
    ...initial,

    setAvailable: (available) =>
      set(available ? { available } : { available, incoming: [], popupId: null, liveQueue: [] }),

    sync: async () => {
      const { syncing, feedUnavailable } = get();
      if (!canReceive() || feedUnavailable) return;
      if (syncing) {
        syncAgain = true; // pick up whatever arrived meanwhile
        return;
      }
      set({ syncing: true });
      syncAgain = false;
      try {
        const list = await requestService.listIncoming();
        // Re-check: they may have gone offline or accepted something meanwhile.
        if (!canReceive()) return set({ syncing: false, liveQueue: [] });
        const ids = new Set(list.map((r) => r.id));
        set((s) => ({
          incoming: newestFirst(mergeKnown(list, s.incoming)),
          syncing: false,
          lastSyncedAt: Date.now(),
          // Every id queued before this fetch started is in it unless it's gone
          // (server emits after commit). Ids queued during the fetch wait for the re-sync.
          liveQueue: syncAgain ? s.liveQueue : s.liveQueue.filter((id) => ids.has(id)),
        }));
        // Closes the pop-up if that request was taken / cancelled / expired, and pops
        // a socket-delivered request if one is waiting. Never pops anything else.
        showNextPopup();
      } catch (error) {
        // 404: this backend doesn't have the endpoint — stop asking.
        // Anything else (offline, server asleep): keep what we have, the next resync retries.
        const missing = isAxiosError(error) && error.response?.status === 404;
        set({ syncing: false, ...(missing && { feedUnavailable: true }) });
        showNextPopup();
      }
      if (syncAgain) {
        syncAgain = false;
        void get().sync();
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
          liveQueue: [],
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

        if (d.status === 'cancelled' || d.status === 'expired' || !d.myAssignment) {
          endJob(
            current,
            d.status === 'expired' ? 'expired' : d.status === 'cancelled' ? 'cancelled' : 'removed',
          );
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
        const current = get().job;
        if (
          isAxiosError(error) &&
          error.response?.status === 404 &&
          current?.request.id === job.request.id &&
          isActive(current)
        ) {
          endJob(current, 'removed');
        }
      }
    },

    // Tapping a card: details only, no ringtone.
    openPopup: (requestId) =>
      set((s) => ({
        popupId: requestId,
        popupLive: false,
        liveQueue: s.liveQueue.filter((id) => id !== requestId),
      })),
    closePopup: () => {
      set({ popupId: null });
      showNextPopup();
    },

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
          liveQueue: [],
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
      if (!job) return false;
      return run('start', job.request.id, async () => {
        await requestService.start(job.request.id);
        // The requester may have cancelled while the call was in flight.
        const current = get().job;
        if (current?.request.id === job.request.id && isActive(current)) {
          set({ job: { ...current, status: 'in_progress', waitingForOthers: false } });
        }
      });
    },

    complete: async () => {
      const { job } = get();
      if (!job) return false;
      return run('complete', job.request.id, async () => {
        await requestService.complete(job.request.id);
        const current = get().job;
        if (current?.request.id === job.request.id) set({ job: { ...current, status: 'completed' } });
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

    arrivedIds: [],
    markArrived: () => {
      const { job, arrivedIds } = get();
      if (!job || job.status !== 'in_progress') return;
      const id = job.request.id;
      const next = [id, ...arrivedIds.filter((x) => x !== id)].slice(0, 20);
      set({ arrivedIds: next });
      void secureStorage.setItem(STORAGE_KEYS.arrivedJobs, JSON.stringify(next)).catch(() => {});
      socketClient.emit(SOCKET_EVENTS.requestArrived, { requestId: id });
    },
    reannounceArrival: (requestId) => {
      const { job, arrivedIds } = get();
      if (job?.request.id !== requestId || job.status !== 'in_progress') return;
      if (arrivedIds.includes(requestId)) socketClient.emit(SOCKET_EVENTS.requestArrived, { requestId });
    },
    clearMessages: () => set({ error: null, notice: null }),
    dismissEndedJob: () => {
      set({ endedJob: null });
      showNextPopup(); // a request that arrived meanwhile can pop now
    },
    reset: () => {
      syncAgain = false;
      set(initial);
    },

    onNewId: (requestId) => {
      if (!canReceive()) return;
      set((s) => ({ liveQueue: [requestId, ...s.liveQueue.filter((id) => id !== requestId)] }));
      // Load the full broadcast list now: shows this request on top and the others below,
      // then pops it (see showNextPopup at the end of sync).
      void get().sync();
    },

    onNew: (summary) => {
      if (!canReceive()) return;
      set((s) => ({
        incoming: newestFirst([summary, ...s.incoming.filter((r) => r.id !== summary.id)]),
        liveQueue: [summary.id, ...s.liveQueue.filter((id) => id !== summary.id)],
      }));
      showNextPopup();
      void get().sync(); // the rest of the broadcast list
    },

    onClosed: (requestId) => dropIncoming(requestId),

    onCancelled: (requestId) => {
      dropIncoming(requestId);
      const { job } = get();
      if (job?.request.id === requestId && isActive(job)) endJob(job, 'cancelled');
    },

    onConfirmed: (requestId) => {
      const { job } = get();
      if (job?.request.id === requestId) set({ job: { ...job, waitingForOthers: false } });
    },
  };
});

// Arrival is remembered on the phone (see arrivedIds): load it once at start-up.
void secureStorage
  .getItem(STORAGE_KEYS.arrivedJobs)
  .then((raw) => {
    const ids: unknown = JSON.parse(raw ?? '[]');
    if (Array.isArray(ids)) useVolunteerStore.setState({ arrivedIds: ids.filter((x) => typeof x === 'string') });
  })
  .catch(() => {});
