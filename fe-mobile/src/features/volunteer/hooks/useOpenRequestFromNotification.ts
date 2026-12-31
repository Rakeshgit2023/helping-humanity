import { useEffect } from 'react';

import { clearNotificationTap, useNotificationTap } from '@/hooks/useNotificationTap';

import { useVolunteerStore } from '../store/volunteerStore';

/**
 * Volunteer tapped a "Someone nearby needs help" notification (app was closed or in the
 * background): load the pending list and open that request's pop-up, ready to accept.
 */
export function useOpenRequestFromNotification(enabled: boolean) {
  const response = useNotificationTap();
  const requestId = response?.notification.request.content.data?.requestId;

  useEffect(() => {
    if (!enabled || typeof requestId !== 'string') return;
    clearNotificationTap(); // handle each tap once
    const store = useVolunteerStore.getState();
    void store.sync().finally(() => {
      const { incoming } = useVolunteerStore.getState();
      // Already accepted by others / cancelled: it's gone from the list, nothing to open.
      if (incoming.some((r) => r.id === requestId)) store.openPopup(requestId);
    });
  }, [enabled, requestId]);
}
