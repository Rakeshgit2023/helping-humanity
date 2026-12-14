import type { LocationObject } from 'expo-location';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

import { BACKGROUND_LOCATION, SOCKET_EVENTS, STORAGE_KEYS } from '@/constants/config';
import { checkForNewRequests } from '@/features/volunteer/services/backgroundRequestCheck';
import { socketClient } from '@/services/socket/socket.client';
import { secureStorage } from '@/services/storage/secureStorage';
import { useLocationStore } from '@/store/locationStore';

/**
 * Must be defined at module scope and imported from the root layout, so the OS
 * can find the task when it wakes the app (or a headless JS context) in the background.
 */
TaskManager.defineTask<{ locations: LocationObject[] }>(
  BACKGROUND_LOCATION.taskName,
  async ({ data, error }) => {
    if (error) {
      console.warn('[bg-location] task error:', error.message);
      return;
    }
    const latest = data?.locations?.at(-1);
    if (!latest) return;

    // Logged out while the task was still registered: stop it.
    const token = await secureStorage.getItem(STORAGE_KEYS.accessToken);
    if (!token) {
      await stopBackgroundLocation();
      return;
    }

    // App closed or in background: ring for any new request (socket may be asleep).
    void checkForNewRequests();

    const payload = { lat: latest.coords.latitude, lng: latest.coords.longitude };
    const sent = await socketClient.emitWhenConnected(SOCKET_EVENTS.locationUpdate, payload);
    console.log('[bg-location]', sent ? 'sent' : 'not sent (socket offline)', payload);
    if (sent) useLocationStore.getState().setLastSent(payload);
  },
);

/** Start background updates. Returns false if "Always" permission wasn't granted. */
export async function startBackgroundLocation(): Promise<boolean> {
  const { status } = await Location.requestBackgroundPermissionsAsync();
  if (status !== 'granted') return false;

  if (await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION.taskName)) return true;

  await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION.taskName, {
    accuracy: Location.Accuracy.Balanced,
    timeInterval: BACKGROUND_LOCATION.timeIntervalMs,
    distanceInterval: BACKGROUND_LOCATION.distanceIntervalM,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    // Android: a foreground service keeps updates running after the app is swiped away.
    foregroundService: {
      notificationTitle: 'You are available to help',
      notificationBody: 'Sharing your location so nearby requests can reach you.',
      notificationColor: '#0B3B78',
      killServiceOnDestroy: false,
    },
  });
  return true;
}

export async function stopBackgroundLocation(): Promise<void> {
  try {
    if (await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION.taskName)) {
      await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION.taskName);
    }
  } catch (err) {
    console.warn('[bg-location] stop failed:', err);
  }
}
