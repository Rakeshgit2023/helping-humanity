import { useEffect } from 'react';

import { SOCKET_EVENTS } from '@/constants/config';
import { useVolunteerStore } from '@/features/volunteer/store/volunteerStore';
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

  useEffect(() => {
    if (status !== 'authenticated') return;

    const req = useRequestStore.getState();
    const vol = useVolunteerStore.getState();

    const offs = [
      // requester side
      socketClient.on<AcceptedEvent>(SOCKET_EVENTS.requestAccepted, req.onAccepted),
      socketClient.on<VolunteerLeftEvent>(SOCKET_EVENTS.requestVolunteerLeft, req.onVolunteerLeft),
      socketClient.on<StartedEvent>(SOCKET_EVENTS.requestStarted, req.onStarted),
      socketClient.on<CompletedEvent>(SOCKET_EVENTS.requestCompleted, req.onCompleted),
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
    ];

    return () => {
      offs.forEach((off) => off());
      // Logged out: nothing from this session should leak into the next one.
      useVolunteerStore.getState().reset();
      useRequestStore.getState().finish();
    };
  }, [status]);
}
