export const APP_NAME = 'fe-mobile';

// Render's free tier sleeps when idle; the first request can take about a minute.
export const API_TIMEOUT_MS = 70_000;

export const STORAGE_KEYS = {
  accessToken: 'auth.accessToken',
  refreshToken: 'auth.refreshToken',
  user: 'auth.user',
  /** Request ids a "new request" notification was already shown for (so it rings once). */
  alertedRequests: 'alerts.notifiedRequests',
} as const;

export const SOCKET_EVENTS = {
  locationUpdate: 'location:update',
  // Server → volunteer
  requestNew: 'request:new',
  requestClosed: 'request:closed',
  requestCancelled: 'request:cancelled',
  requestConfirmed: 'request:confirmed',
  // Server → requester
  requestAccepted: 'request:accepted',
  requestVolunteerLeft: 'request:volunteer_left',
  requestStarted: 'request:started',
  requestCompleted: 'request:completed',
  // Server → volunteer: the requester reviewed their work report
  requestReviewed: 'request:reviewed',
  // Server → volunteer: a teammate sent the work report for the whole team
  requestTeamSubmitted: 'request:team_submitted',
  // Request chat (room id = request id)
  chatJoin: 'chat:join',
  chatMessage: 'chat:message',
  chatClosed: 'chat:closed',
  /** Needs the server to relay it to the room (see chat-socket.ts). Ignored until then. */
  chatTyping: 'chat:typing',
  chatError: 'chat:error',
  chatParticipantJoined: 'chat:participant_joined',
  chatParticipantLeft: 'chat:participant_left',
} as const;

export const LOCATION_TRACKING = {
  timeIntervalMs: 1000,
  distanceIntervalM: 200,
} as const;

/** Volunteers only: keeps reporting location while the app is in the background or closed. */
export const BACKGROUND_LOCATION = {
  taskName: 'volunteer-background-location',
  // Also the heartbeat that checks for new requests while the app is closed,
  // so it must fire even when the volunteer isn't moving (distance 0).
  timeIntervalMs: 30_000,
  distanceIntervalM: 0,
} as const;
