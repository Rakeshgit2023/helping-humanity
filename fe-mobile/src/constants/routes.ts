export const ROUTES = {
  login: '/(auth)/login',
  register: '/(auth)/register',
  home: '/(protected)/(tabs)/home',
  activity: '/(protected)/(tabs)/activity',
  impact: '/(protected)/(tabs)/impact',
  requestFlow: '/(protected)/request/flow',
  profile: '/(protected)/(tabs)/profile',
  settings: '/(protected)/(tabs)/settings',
} as const;

export const requestFormRoute = (category: string) =>
  ({ pathname: '/(protected)/request/form', params: { category } }) as const;

/** Request chat. `title` is shown in the header until the screen knows better. */
export const chatRoute = (requestId: string, title?: string) =>
  ({ pathname: '/(protected)/chat/[requestId]', params: { requestId, title: title ?? '' } }) as const;

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES];
