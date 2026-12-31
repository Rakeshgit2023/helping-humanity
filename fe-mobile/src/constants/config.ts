export const APP_NAME = 'fe-mobile';

// Render's free tier sleeps when idle; the first request can take about a minute.
export const API_TIMEOUT_MS = 70_000;

export const STORAGE_KEYS = {
  accessToken: 'auth.accessToken',
  refreshToken: 'auth.refreshToken',
  user: 'auth.user',
  /** Request ids a "new request" notification was already shown for (so it rings once). */
  alertedRequests: 'alerts.notifiedRequests',
  /** Jobs this volunteer tapped "I've arrived" on (live-only on the server, so kept here). */
  arrivedJobs: 'volunteer.arrivedJobs',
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
  // Both ways, live only (not stored on the server)
  requestArrived: 'request:arrived',
  requestArrivalCheck: 'request:arrival_check',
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
