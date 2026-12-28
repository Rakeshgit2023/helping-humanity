export const ROUTES = {
  login: '/(auth)/login',
  register: '/(auth)/register',
  home: '/(protected)/(tabs)/home',
  activity: '/(protected)/(tabs)/activity',
  impact: '/(protected)/(tabs)/impact',
  requestFlow: '/(protected)/request/flow',
  profile: '/(protected)/(tabs)/profile',
  settings: '/(protected)/(tabs)/settings',
  /** Volunteer: proof photos + note to complete the current job. */
  completeJob: '/(protected)/job/complete',
  /** Requester: full-screen review of a work report. Use `reviewWorkRoute()`. */
  reviewWork: '/(protected)/job/review',
} as const;

/** Open the requester's review form for one work report. */
export const reviewWorkRoute = (r: { id: string; requestId: string }) => ({
  pathname: ROUTES.reviewWork,
  params: { reportId: r.id, requestId: r.requestId },
});

export const requestFormRoute = (category: string) =>
  ({ pathname: '/(protected)/request/form', params: { category } }) as const;

export const chatRoute = (requestId: string) =>
  ({ pathname: '/(protected)/chat/[requestId]', params: { requestId } }) as const;

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES];
