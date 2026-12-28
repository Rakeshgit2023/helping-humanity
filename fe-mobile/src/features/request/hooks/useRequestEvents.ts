import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { SOCKET_EVENTS } from '@/constants/config';
import { refreshReviews } from '@/features/review/hooks/useReviews';
import { ensureUpdatesPermission, notifyWorkDone } from '@/features/review/services/workDoneAlert';
import type { ReviewedEvent, TeamSubmittedEvent } from '@/features/review/types/review.types';
import { teamLabel } from '@/features/review/utils/team';
import { useVolunteerStore } from '@/features/volunteer/store/volunteerStore';
import { onResync } from '@/services/socket/onResync';
import { socketClient } from '@/services/socket/socket.client';
import { useAuthStore } from '@/store/authStore';

import { useRequestStore } from '../store/requestStore';
import type {
  AcceptedEvent,
  CompletedEvent,
  RequestIdEvent,
  RequestSummary,
  StartedEvent,
  VolunteerLeftEvent,
} from '../types/events.types';

/**
 * Routes realtime request events from the socket into the right store:
 * requester events → requestStore, volunteer events → volunteerStore.
 * Mounted once in the protected layout. Clears volunteer state on logout.
 */
export function useRequestEvents() {
  const status = useAuthStore((s) => s.status);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (status !== 'authenticated') return;

    const req = useRequestStore.getState();
    const vol = useVolunteerStore.getState();

    const offs = [
      // requester side
      socketClient.on<AcceptedEvent>(SOCKET_EVENTS.requestAccepted, (e) => {
        req.onAccepted(e);
        // Someone is coming: from now on they'll want to hear when the work is done.
        if (useAuthStore.getState().user?.role !== 'volunteer') void ensureUpdatesPermission();
      }),
      socketClient.on<VolunteerLeftEvent>(SOCKET_EVENTS.requestVolunteerLeft, req.onVolunteerLeft),
      socketClient.on<StartedEvent>(SOCKET_EVENTS.requestStarted, req.onStarted),
      socketClient.on<CompletedEvent>(SOCKET_EVENTS.requestCompleted, (e) => {
        req.onCompleted(e);
        // A work report arrived: the review card (Activity), home banner and pop-up pick it up.
        if (e.reviewNeeded) {
          void refreshReviews(queryClient);
          if (e.report) {
            void notifyWorkDone(teamLabel(e.report.team ?? [e.report.volunteer]), e.requestId, (e.report.team?.length ?? 1) > 1);
          }
        }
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
      socketClient.on<RequestIdEvent>(SOCKET_EVENTS.requestCancelled, (e) =>
        vol.onCancelled(e.requestId),
      ),
      socketClient.on<RequestIdEvent>(SOCKET_EVENTS.requestConfirmed, (e) =>
        vol.onConfirmed(e.requestId),
      ),
      socketClient.on<TeamSubmittedEvent>(SOCKET_EVENTS.requestTeamSubmitted, (e) => {
        vol.onTeamSubmitted(e);
        void refreshReviews(queryClient);
      }),
      socketClient.on<ReviewedEvent>(SOCKET_EVENTS.requestReviewed, (e) => {
        vol.onReviewed(e);
        void refreshReviews(queryClient);
      }),
      // Missed a report / review while offline or in the background: catch up once.
      onResync(() => void refreshReviews(queryClient)),
    ];

    return () => {
      offs.forEach((off) => off());
      // Logged out: nothing from this session should leak into the next one.
      useVolunteerStore.getState().reset();
      useRequestStore.getState().finish();
      queryClient.removeQueries({ queryKey: ['reviews'] });
    };
  }, [status, queryClient]);
}
