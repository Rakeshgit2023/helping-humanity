import type { NotificationResponse } from 'expo-notifications';

/**
 * Web has no notification taps, and expo-notifications throws on
 * `getLastNotificationResponse` there, which crashed the whole signed-in area.
 */
export const useNotificationTap = (): NotificationResponse | null => null;
export const clearNotificationTap = () => {};
