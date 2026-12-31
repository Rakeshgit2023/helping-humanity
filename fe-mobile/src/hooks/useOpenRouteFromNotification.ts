import { router, type Href } from 'expo-router';
import { useEffect } from 'react';

import { clearNotificationTap, useNotificationTap } from './useNotificationTap';

/**
 * Tapped a "request update" notification (accepted / started / confirmed…): open the
 * screen it points at. Chat and new-request notifications have their own handlers.
 */
export function useOpenRouteFromNotification(enabled: boolean) {
  const response = useNotificationTap();
  const route = response?.notification.request.content.data?.route;

  useEffect(() => {
    if (!enabled || typeof route !== 'string') return;
    clearNotificationTap(); // handle each tap once
    router.navigate(route as Href);
  }, [enabled, route]);
}
