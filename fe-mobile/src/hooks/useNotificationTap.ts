import { clearLastNotificationResponse, useLastNotificationResponse } from 'expo-notifications';

/** The notification the user last tapped (null if none). See the .web version for why it exists. */
export const useNotificationTap = useLastNotificationResponse;
export const clearNotificationTap = clearLastNotificationResponse;
