import { isAxiosError } from 'axios';
import { create } from 'zustand';

import { toAppError } from '@/utils/errorHandler';

import { requestService } from '../services/request.service';
import type {
  AcceptedEvent,
  CompletedEvent,
  StartedEvent,
  VolunteerLeftEvent,
} from '../types/events.types';
import type { AcceptedVolunteer, FlowStage, HelpRequest, RequestDraft } from '../types/request.types';

/** How often to repeat POST /request/:id/volunteers while waiting. Volunteers move into range. */
const SEARCH_REPEAT_MS = 15_000;

let searchTimer: ReturnType<typeof setInterval> | null = null;
function stopSearchLoop() {
  if (searchTimer) clearInterval(searchTimer);
  searchTimer = null;
}

interface RequestState {
  request: HelpRequest | null;
  /** What the user submitted. Kept after a failure so they can retry or edit. */
  draft: RequestDraft | null;
  error: string | null;
  stage: FlowStage | null;
  /** Last failure of find/proceed/cancel — shown inline, doesn't kill the flow. */
  actionError: string | null;
  /** A proceed/cancel call is in flight. */
  busy: boolean;
  raise: (draft: RequestDraft) => Promise<void>;
  retry: () => Promise<void>;
  setStage: (stage: FlowStage | null) => void;
  startSearch: () => void;
  searchNow: () => Promise<void>;
  proceed: () => Promise<boolean>;
  cancel: () => Promise<boolean>;
  /** Clear a request that is over (completed / cancelled / expired). */
  finish: () => void;
  clearActionError: () => void;
  // Realtime events from the server (see useRequestEvents)
  onAccepted: (e: AcceptedEvent) => void;
  onVolunteerLeft: (e: VolunteerLeftEvent) => void;
  onStarted: (e: StartedEvent) => void;
  onCompleted: (e: CompletedEvent) => void;
}

export const useRequestStore = create<RequestState>((set, get) => ({
  request: null,
  draft: null,
  error: null,
  stage: null,
  actionError: null,
  busy: false,

  raise: async (draft) => {
    stopSearchLoop();
    set({ draft, error: null, actionError: null, request: null, stage: 'raising' });
    try {
      const request = await requestService.createRequest(draft);
      set({ request, draft: null });
    } catch (error) {
      // Keep the draft so "Try again" / "Edit request" don't lose what was typed.
      set({ error: toAppError(error).message, stage: null });
    }
  },

  retry: async () => {
    const { draft } = get();
    if (draft) await get().raise(draft);
  },

  setStage: (stage) => set({ stage }),

  /** Raised → searching. Calls the API now, then keeps re-checking in the background. */
  startSearch: () => {
    const { request } = get();
    if (!request) return;
    set({
      request: { ...request, searchStartedAt: request.searchStartedAt ?? Date.now() },
      stage: 'searching',
    });
    startSearchLoop(get().searchNow);
  },

  searchNow: async () => {
    const id = get().request?.id;
    if (!id) return stopSearchLoop();
    try {
      const result = await requestService.findVolunteers(id);
      const current = get().request;
      if (!current || current.id !== id) return; // cancelled meanwhile
      const notifiedIds = Array.from(
        new Set([...current.notifiedIds, ...result.notifiedVolunteerIds]),
      );
      set({
        actionError: null,
        request: {
          ...current,
          status: result.request.status,
          broadcastRadiusKm: result.request.broadcastRadiusKm,
          volunteers: result.volunteers,
          notifiedIds,
          searched: true,
        },
      });
      if (result.request.status !== 'broadcasted') stopSearchLoop();
    } catch (error) {
      const appError = toAppError(error);
      // The server refuses to search once the request moved on ("Request is accepted, …").
      // That's the fallback if we missed the realtime event (e.g. app was in background).
      const moved = statusFromSearchError(appError.message);
      if (moved) {
        stopSearchLoop();
        updateIfCurrent(id, (r) => ({ ...r, status: moved }));
        return;
      }
      // Other 400s: not searchable any more. Network errors: keep trying.
      if (appError.kind === 'validation' || appError.kind === 'auth') stopSearchLoop();
      set({ actionError: appError.message });
    }
  },

  proceed: async () => {
    const { request } = get();
    if (!request) return false;
    set({ busy: true, actionError: null });
    try {
      await requestService.proceed(request.id);
      stopSearchLoop();
      set({ busy: false, request: { ...request, status: 'accepted' } });
      return true;
    } catch (error) {
      set({ busy: false, actionError: toAppError(error).message });
      return false;
    }
  },

  /** Cancels on the server (if it was created), then clears local state. */
  cancel: async () => {
    const { request } = get();
    if (request) {
      set({ busy: true, actionError: null });
      try {
        await requestService.cancel(request.id);
      } catch (error) {
        const appError = toAppError(error);
        // Already completed/cancelled/expired or deleted on the server: nothing to cancel,
        // so just clear it here — otherwise the user could never raise a new request.
        const alreadyOver =
          /already (completed|cancelled|expired)|not found/i.test(appError.message) ||
          (isAxiosError(error) && error.response?.status === 404);
        if (!alreadyOver) {
          set({ busy: false, actionError: appError.message });
          return false;
        }
      }
    }
    stopSearchLoop();
    set({ request: null, draft: null, error: null, actionError: null, stage: null, busy: false });
    return true;
  },

  finish: () => {
    stopSearchLoop();
    set({ request: null, draft: null, error: null, actionError: null, stage: null, busy: false });
  },

  clearActionError: () => set({ actionError: null }),

  onAccepted: (e) =>
    updateIfCurrent(e.requestId, (r) => {
      const name = [e.volunteer.firstName, e.volunteer.lastName].filter(Boolean).join(' ');
      const others = r.accepted.filter((v) => v.id !== e.volunteer.id);
      return {
        ...r,
        status: e.status,
        accepted: [...others, { id: e.volunteer.id, name, state: 'accepted' }],
      };
    }),

  onVolunteerLeft: (e) => {
    updateIfCurrent(e.requestId, (r) => ({
      ...r,
      status: e.status,
      accepted: r.accepted.filter((v) => v.id !== e.volunteerId),
    }));
    // Reopened: the server already alerted nearby volunteers; keep searching.
    if (e.status === 'broadcasted') startSearchLoop(get().searchNow);
  },

  onStarted: (e) =>
    updateIfCurrent(e.requestId, (r) => ({
      ...r,
      status: e.status,
      accepted: setVolunteerState(r.accepted, e.volunteerId, 'started'),
    })),

  onCompleted: (e) =>
    updateIfCurrent(e.requestId, (r) => ({
      ...r,
      status: e.status,
      accepted: setVolunteerState(r.accepted, e.volunteerId, 'done'),
    })),
}));

/** "Request is accepted, volunteers cannot be searched now" → 'accepted'. */
function statusFromSearchError(message: string): HelpRequest['status'] | null {
  if (/request has expired/i.test(message)) return 'expired';
  const m = /request is (accepted|in_progress|completed|cancelled|expired)/i.exec(message);
  return m ? (m[1].toLowerCase() as HelpRequest['status']) : null;
}

function startSearchLoop(searchNow: () => Promise<void>) {
  if (searchTimer) return; // already looping (e.g. re-opened from Activity)
  searchNow();
  searchTimer = setInterval(searchNow, SEARCH_REPEAT_MS);
}

/** Apply an event only if it's about the request we're showing. */
function updateIfCurrent(requestId: string, fn: (r: HelpRequest) => HelpRequest) {
  const { request } = useRequestStore.getState();
  if (!request || request.id !== requestId) return;
  const next = fn(request);
  if (next.status !== 'broadcasted') stopSearchLoop();
  useRequestStore.setState({ request: next });
}

function setVolunteerState(
  list: AcceptedVolunteer[],
  id: string,
  state: AcceptedVolunteer['state'],
): AcceptedVolunteer[] {
  return list.map((v) => (v.id === id ? { ...v, state } : v));
}
