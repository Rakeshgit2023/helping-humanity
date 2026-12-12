export const APP_NAME = 'fe-mobile';

// Render's free tier sleeps when idle; the first request can take about a minute.
export const API_TIMEOUT_MS = 70_000;

export const STORAGE_KEYS = {
  accessToken: 'auth.accessToken',
  refreshToken: 'auth.refreshToken',
  user: 'auth.user',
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
} as const;

export const LOCATION_TRACKING = {
  timeIntervalMs: 1000,
  distanceIntervalM: 200,
} as const;

/** Volunteers only: keeps reporting location while the app is in the background or closed. */
export const BACKGROUND_LOCATION = {
  taskName: 'volunteer-background-location',
  timeIntervalMs: 60_000,
  distanceIntervalM: 100,
} as const;
