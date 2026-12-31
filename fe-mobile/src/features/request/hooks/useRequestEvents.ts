import { useEffect } from 'react';

import { SOCKET_EVENTS } from '@/constants/config';
import { useVolunteerStore } from '@/features/volunteer/store/volunteerStore';
import { onResync } from '@/services/socket/onResync';
import { socketClient } from '@/services/socket/socket.client';
import { useAuthStore } from '@/store/authStore';

import { useRequestStore } from '../store/requestStore';
import type { HelpRequest } from '../types/request.types';
import type {
  AcceptedEvent,
  CompletedEvent,
  RequestIdEvent,
  RequestSummary,
  StartedEvent,
  VolunteerLeftEvent,
} from '../types/events.types';
import {
  noticeAccepted,
  noticeArrived,
  noticeCompleted,
  noticeConfirmed,
  noticeJobCancelledInBackground,
  noticeStarted,
  noticeVolunteerLeft,
} from '../utils/updateNotices';

/** Apply a requester event, then notify — only if it's about the request on screen. */
function withNotice<E>(
  requestId: string,
  apply: (e: E) => void,
  notice: (before: HelpRequest, e: E) => void,
  e: E,
) {
  // Read first: the notice needs names from before the update (e.g. who just left).
  const before = useRequestStore.getState().request;
  apply(e);
  if (before?.id === requestId) notice(before, e);
}

/**
 * Routes realtime request events from the socket into the right store:
 * requester events → requestStore, volunteer events → volunteerStore.
 * Mounted once in the protected layout. Clears volunteer state on logout.
 */
export function useRequestEvents() {
  const status = useAuthStore((s) => s.status);

  useEffect(() => {
    if (status !== 'authenticated') return;

    const req = useRequestStore.getState();
    const vol = useVolunteerStore.getState();

    const offs = [
      // requester side: update the screen, then tell the requester what changed
      socketClient.on<AcceptedEvent>(SOCKET_EVENTS.requestAccepted, (e) =>
        withNotice(e.requestId, req.onAccepted, noticeAccepted, e),
      ),
      socketClient.on<VolunteerLeftEvent>(SOCKET_EVENTS.requestVolunteerLeft, (e) =>
        withNotice(e.requestId, req.onVolunteerLeft, noticeVolunteerLeft, e),
      ),
      socketClient.on<StartedEvent>(SOCKET_EVENTS.requestStarted, (e) =>
        withNotice(e.requestId, req.onStarted, noticeStarted, e),
      ),
      socketClient.on<CompletedEvent>(SOCKET_EVENTS.requestCompleted, (e) =>
        withNotice(e.requestId, req.onCompleted, noticeCompleted, e),
      ),
      // "I've arrived" is live-only (not stored on the server): see volunteerStore.arrivedIds.
      socketClient.on<{ requestId: string; volunteerId: string }>(SOCKET_EVENTS.requestArrived, (e) => {
        if (!e?.requestId || !e.volunteerId) return;
        withNotice(
          e.requestId,
          () => req.onArrived(e.requestId, e.volunteerId),
          (before) => noticeArrived(before, e.volunteerId),
          e,
        );
      }),
      // The requester's app asks who has arrived (it reopened): answer if we have.
      socketClient.on<RequestIdEvent>(SOCKET_EVENTS.requestArrivalCheck, (e) => {
        if (e?.requestId) useVolunteerStore.getState().reannounceArrival(e.requestId);
      }),
      // After (re)connecting, both sides catch up on arrival. A short wait first: the server
      // puts us back in the request's room just after the connection opens.
      onResync(() => {
        setTimeout(() => {
          const mine = useRequestStore.getState().request;
          if (mine?.status === 'in_progress') {
            socketClient.emit(SOCKET_EVENTS.requestArrivalCheck, { requestId: mine.id });
          }
          const job = useVolunteerStore.getState().job;
          if (job) useVolunteerStore.getState().reannounceArrival(job.request.id);
        }, 1500);
      }),
      // volunteer side
      // The server may send the whole request, or just { requestId }. Either way the
      // broadcast list (GET /request/my-broadcasts) is loaded right away, the new request
      // goes on top, and it pops + rings. Only this socket event ever pops a request.
      socketClient.on<RequestSummary | RequestIdEvent>(SOCKET_EVENTS.requestNew, (e) => {
        if ('title' in e) vol.onNew(e);
        else if (e?.requestId) vol.onNewId(e.requestId);
      }),
      socketClient.on<RequestIdEvent>(SOCKET_EVENTS.requestClosed, (e) => vol.onClosed(e.requestId)),
      socketClient.on<RequestIdEvent>(SOCKET_EVENTS.requestCancelled, (e) => {
        const job = useVolunteerStore.getState().job;
        vol.onCancelled(e.requestId);
        if (job?.request.id === e.requestId) noticeJobCancelledInBackground(job);
      }),
      socketClient.on<RequestIdEvent>(SOCKET_EVENTS.requestConfirmed, (e) => {
        const job = useVolunteerStore.getState().job;
        // Only news if they were still waiting on it (the event can repeat).
        const wasWaiting = job?.request.id === e.requestId && job.waitingForOthers;
        vol.onConfirmed(e.requestId);
        if (wasWaiting) noticeConfirmed(job);
      }),
    ];

    return () => {
      offs.forEach((off) => off());
      // Logged out: nothing from this session should leak into the next one.
      useVolunteerStore.getState().reset();
      useRequestStore.getState().finish();
    };
  }, [status]);
}
