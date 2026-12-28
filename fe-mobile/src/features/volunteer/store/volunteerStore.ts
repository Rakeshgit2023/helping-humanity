import { isAxiosError } from 'axios';
import { create } from 'zustand';

import { getCurrentCoords } from '@/features/location/services/getCurrentCoords';
import type { CancelReason } from '@/features/request/constants/cancelReasons';
import { requestService } from '@/features/request/services/request.service';
import { reviewService } from '@/features/review/services/review.service';
import type { RequestSummary } from '@/features/request/types/events.types';
import type {
  Review,
  ReportStatus,
  ReviewedEvent,
  TeamSubmittedEvent,
  WorkReportDraft,
} from '@/features/review/types/review.types';
import { useAuthStore } from '@/store/authStore';
import { toAppError } from '@/utils/errorHandler';

import { requesterName } from '../utils/summary';

export type JobStatus = 'accepted' | 'in_progress' | 'completed';
type Action = 'accept' | 'decline' | 'start' | 'complete' | 'dropOut';

/** What the volunteer sent when completing, and the requester's verdict once it arrives. */
export interface JobReport {
  id: string;
  status: ReportStatus;
  note: string;
  /** Remote URLs once uploaded. */
  photos: string[];
  submittedAt: string;
  review: Review | null;
  /** Who submitted it — on a team job it may be a teammate. */
  volunteer?: { id: string; firstName: string; lastName: string | null };
  /** Everyone it covers; the review counts for each of them. */
  team?: { id: string; firstName: string; lastName: string | null }[];
}

export interface VolunteerJob {
  request: RequestSummary;
  status: JobStatus;
  /** Accepted, but other slots are still open — the server won't allow Start yet. */
  waitingForOthers: boolean;
  /** Set after "Mark as complete": the proof sent for review. */
  report?: JobReport | null;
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
  /** A requester just reviewed this volunteer's work — celebrated in a pop-up. */
  newReview: ReviewedEvent | null;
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
  start: () => Promise<void>;
  /** Sends the work report (note + proof photos). True on success. */
  complete: (report: WorkReportDraft) => Promise<boolean>;
  dropOut: (reason?: CancelReason) => Promise<boolean>;
  clearJob: () => void;
  clearMessages: () => void;
  dismissEndedJob: () => void;
  dismissNewReview: () => void;
  reset: () => void;

  // Realtime events (see useRequestEvents)
  /** "request:new" with only an id: queue its pop-up and load the broadcast list. */
  onNewId: (requestId: string) => void;
  /** "request:new" with the whole request. */
  onNew: (summary: RequestSummary) => void;
  onClosed: (requestId: string) => void;
  onCancelled: (requestId: string) => void;
  onConfirmed: (requestId: string) => void;
  onReviewed: (e: ReviewedEvent) => void;
  /** A teammate sent the work report for the whole team: this job is done too. */
  onTeamSubmitted: (e: TeamSubmittedEvent) => void;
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
  newReview: null as ReviewedEvent | null,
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
        // Already sent the work report (others may still be working): nothing to do here,
        // and treating it as open would stop new requests from reaching this volunteer.
        if (detail.myAssignment.completedAt) return;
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
        } else if (d.status === 'completed' || d.myAssignment.completedAt) {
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
      if (!job) return;
      await run('start', job.request.id, async () => {
        await requestService.start(job.request.id);
        // The requester may have cancelled while the call was in flight.
        const current = get().job;
        if (current?.request.id === job.request.id && isActive(current)) {
          set({ job: { ...current, status: 'in_progress', waitingForOthers: false } });
        }
      });
    },

    complete: async (draft) => {
      const { job } = get();
      if (!job) return false;
      const id = job.request.id;
      const markDone = (report: JobReport | null) => {
        const current = get().job;
        if (current?.request.id === id) {
          set({ job: { ...current, status: 'completed', report: report ?? current.report ?? null } });
        }
      };

      set({ busy: { action: 'complete', requestId: id }, error: null });
      try {
        const { report } = await requestService.complete(id, draft);
        markDone({ ...report, review: null });
        set({ busy: null });
        return true;
      } catch (error) {
        // Slow network: the upload can time out here after the server already saved it.
        // Ask the server before telling the volunteer it failed (a retry would be refused).
        // Also covers a teammate submitting for the team a moment before us.
        try {
          const d = await requestService.getDetail(id);
          if (d.myAssignment?.completedAt) {
            const [saved] = await reviewService.reportsFor(id).catch(() => []);
            markDone(saved ? { ...saved } : null);
            const me = useAuthStore.getState().user?.id;
            const byTeammate = saved && saved.volunteer.id !== me ? saved.volunteer.firstName : null;
            set({
              busy: null,
              notice: byTeammate
                ? `${byTeammate} already submitted the work for your team — no need to send it again.`
                : null,
            });
            return true;
          }
        } catch {
          // Can't reach the server either: report the original error.
        }
        set({ busy: null, error: toAppError(error).message });
        return false;
      }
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
    dismissNewReview: () => set({ newReview: null }),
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

    onReviewed: (e) => {
      const { job } = get();
      // The finished job may still be on Activity: show the verdict there too.
      if (job?.request.id === e.requestId && job.report) {
        set({ job: { ...job, report: { ...job.report, status: e.status, review: e.review } } });
      }
      set({ newReview: e });
    },

    onTeamSubmitted: (e) => {
      const { job } = get();
      if (job?.request.id !== e.requestId) return;
      set({
        job: { ...job, status: 'completed', report: { ...e.report, review: null } },
        // If they were halfway through their own report, the Complete screen closes on its own.
        notice: `${e.submittedBy.firstName} submitted the work for your team. You’ll all be verified once ${requesterName(job.request, 'the requester')} confirms it.`,
      });
    },
  };
});
