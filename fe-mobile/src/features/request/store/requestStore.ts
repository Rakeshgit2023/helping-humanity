import { isAxiosError } from 'axios';
import { create } from 'zustand';

import { toAppError } from '@/utils/errorHandler';

import type { CancelReason } from '../constants/cancelReasons';
import { requestService } from '../services/request.service';
import type {
  AcceptedEvent,
  CompletedEvent,
  StartedEvent,
  VolunteerLeftEvent,
} from '../types/events.types';
import type { AcceptedVolunteer, FlowStage, HelpRequest, RequestDraft } from '../types/request.types';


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
  /** `silent`: background refresh — never surfaces an error banner. */
  searchNow: (opts?: { silent?: boolean }) => Promise<void>;
  proceed: () => Promise<boolean>;
  cancel: (reason?: CancelReason) => Promise<boolean>;
  /** Clear a request that is over (completed / cancelled / expired). */
  finish: () => void;
  /** Re-read the request's status from GET /request/{id}. */
  refreshStatus: () => Promise<void>;
  clearActionError: () => void;
  // Realtime events from the server (see useRequestEvents)
  onAccepted: (e: AcceptedEvent) => void;
  onVolunteerLeft: (e: VolunteerLeftEvent) => void;
  onStarted: (e: StartedEvent) => void;
  /** A volunteer tapped "I've arrived" (live-only event). */
  onArrived: (requestId: string, volunteerId: string) => void;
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

  /** Raised → searching. Calls the API once; updates then arrive over the socket. */
  startSearch: () => {
    const { request } = get();
    if (!request) return;
    set({
      request: { ...request, searchStartedAt: request.searchStartedAt ?? Date.now() },
      stage: 'searching',
    });
    void get().searchNow();
  },

  searchNow: async (opts) => {
    const id = get().request?.id;
    if (!id) return;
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
    } catch (error) {
      const appError = toAppError(error);
      // The server refuses to search once the request moved on ("Request is accepted, …").
      // That's the fallback if we missed the realtime event (e.g. app was in background).
      const moved = statusFromSearchError(appError.message);
      if (moved) {
        updateIfCurrent(id, (r) => ({ ...r, status: moved }));
        return;
      }
      if (!opts?.silent) set({ actionError: appError.message });
    }
  },

  proceed: async () => {
    const { request } = get();
    if (!request) return false;
    set({ busy: true, actionError: null });
    try {
      await requestService.proceed(request.id);
      set({ busy: false, request: { ...request, status: 'accepted' } });
      return true;
    } catch (error) {
      set({ busy: false, actionError: toAppError(error).message });
      return false;
    }
  },

  /** Cancels on the server (if it was created), then clears local state. */
  cancel: async (reason) => {
    const { request } = get();
    if (request) {
      set({ busy: true, actionError: null });
      try {
        await requestService.cancel(request.id, reason);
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
    set({ request: null, draft: null, error: null, actionError: null, stage: null, busy: false });
    return true;
  },

  finish: () => {
    set({ request: null, draft: null, error: null, actionError: null, stage: null, busy: false });
  },

  clearActionError: () => set({ actionError: null }),

  refreshStatus: async () => {
    const id = get().request?.id;
    if (!id) return;
    try {
      const detail = await requestService.getDetail(id);
      updateIfCurrent(id, (r) => ({ ...r, status: detail.status }));
      // Reopened while we weren't listening: refresh the nearby list once.
      if (detail.status === 'broadcasted' && get().request?.searchStartedAt) {
        void get().searchNow();
      }
    } catch {
      // Offline / server asleep: the next reconnect / foreground catches up.
    }
  },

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
      // Cancelled after accepting: take them off the radar too.
      volunteers: r.volunteers.filter((v) => v.volunteerId !== e.volunteerId),
      notifiedIds: r.notifiedIds.filter((id) => id !== e.volunteerId),
    }));
    // Reopened: the server already alerted nearby volunteers; refresh the radar once.
    if (e.status === 'broadcasted') void get().searchNow();
  },

  onStarted: (e) =>
    updateIfCurrent(e.requestId, (r) => ({
      ...r,
      status: e.status,
      accepted: setVolunteerState(r.accepted, e.volunteerId, 'started'),
    })),

  onArrived: (requestId, volunteerId) =>
    updateIfCurrent(requestId, (r) => ({
      ...r,
      // Never step back from "done".
      accepted: r.accepted.map((v) => (v.id === volunteerId && v.state !== 'done' ? { ...v, state: 'arrived' } : v)),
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

/** Apply an event only if it's about the request we're showing. */
function updateIfCurrent(requestId: string, fn: (r: HelpRequest) => HelpRequest) {
  const { request } = useRequestStore.getState();
  if (!request || request.id !== requestId) return;
  const next = fn(request);
  useRequestStore.setState({ request: next });
}

function setVolunteerState(
  list: AcceptedVolunteer[],
  id: string,
  state: AcceptedVolunteer['state'],
): AcceptedVolunteer[] {
  return list.map((v) => (v.id === id ? { ...v, state } : v));
}
