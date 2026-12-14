import { useEffect } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';

import { LOCATION_TRACKING, SOCKET_EVENTS } from '@/constants/config';
import { socketClient } from '@/services/socket/socket.client';
import { useVolunteerStore } from '@/features/volunteer/store/volunteerStore';
import { useAuthStore } from '@/store/authStore';
import { useLocationStore } from '@/store/locationStore';

import { startBackgroundLocation, stopBackgroundLocation } from '../tasks/backgroundLocation.task';

/**
 * While the user is authenticated: open the socket, ask for location
 * permission, and stream lat/lng over the socket. Cleans up on logout.
 *
 * - Volunteer: background task keeps sending even when the app is in the
 *   background or closed (needs "Allow all the time" permission). If that's
 *   denied, falls back to foreground-only.
 * - Volunteer set to Offline: no location is sent at all (socket stays up for job events).
 * - User: sends only while the app is open; tracking stops when it's backgrounded.
 */
export function useLocationSharing() {
  const status = useAuthStore((state) => state.status);
  const role = useAuthStore((state) => state.user?.role);
  const available = useVolunteerStore((state) => state.available);

  useEffect(() => {
    if (status !== 'authenticated') return;

    const { setSocketConnected, setPermission, setBackgroundEnabled, setLastSent, reset } =
      useLocationStore.getState();
    let subscription: Location.LocationSubscription | null = null;
    let cancelled = false;
    let latest: { lat: number; lng: number } | null = null;

    const send = (payload: { lat: number; lng: number }) => {
      const sent = socketClient.emit(SOCKET_EVENTS.locationUpdate, payload);
      console.log('[location]', sent ? 'sent' : 'not sent (socket offline)', payload);
      if (sent) setLastSent(payload);
    };

    const socket = socketClient.connect();
    socket.on('connect', () => {
      console.log('[socket] connected:', socket.id);
      setSocketConnected(true);
      // A fix may have arrived while the socket was still connecting/reconnecting.
      if (latest) send(latest);
    });
    socket.on('disconnect', (reason) => {
      console.log('[socket] disconnected:', reason);
      setSocketConnected(false);
    });
    socket.on('connect_error', (err) => {
      console.warn('[socket] connect_error:', err.message);
      setSocketConnected(false);
    });
    if (socket.connected) setSocketConnected(true);

    const startForegroundWatch = async () => {
      if (subscription || cancelled) return;
      const sub = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: LOCATION_TRACKING.timeIntervalMs,
          distanceInterval: LOCATION_TRACKING.distanceIntervalM,
        },
        ({ coords }) => {
          latest = { lat: coords.latitude, lng: coords.longitude };
          send(latest);
        },
      );
      if (cancelled || subscription) sub.remove();
      else subscription = sub;
    };

    const stopForegroundWatch = () => {
      subscription?.remove();
      subscription = null;
    };

    // Only used for the foreground-only path (users, or volunteers without "Always").
    let appStateSub: { remove: () => void } | null = null;
    const watchOnlyWhileActive = () => {
      if (AppState.currentState === 'active') startForegroundWatch().catch(logError);
      appStateSub = AppState.addEventListener('change', (next) => {
        if (next === 'active') startForegroundWatch().catch(logError);
        else stopForegroundWatch(); // background/inactive: stop sharing
      });
    };

    (async () => {
      if (role === 'volunteer' && !available) {
        await stopBackgroundLocation();
        setBackgroundEnabled(false);
        return;
      }

      const { status: permission } = await Location.requestForegroundPermissionsAsync();
      if (cancelled) return;

      if (permission !== 'granted') {
        setPermission('denied');
        return;
      }
      setPermission('granted');

      if (role === 'volunteer') {
        const backgroundOn = await startBackgroundLocation();
        if (cancelled) return;
        setBackgroundEnabled(backgroundOn);
        if (backgroundOn) {
          // The background task also reports while the app is open; a foreground
          // watcher on top would only send duplicates.
          return;
        }
        console.warn('[location] background permission denied — sharing only while app is open');
      } else {
        // A previous volunteer session on this device may have left the task running.
        await stopBackgroundLocation();
        if (cancelled) return;
      }

      watchOnlyWhileActive();
    })().catch(logError);

    return () => {
      cancelled = true;
      appStateSub?.remove();
      stopForegroundWatch();
      socketClient.disconnect();
      reset();
      // Logout (or role change): stop the volunteer background task too.
      stopBackgroundLocation();
    };
  }, [status, role, available]);
}

function logError(err: unknown) {
  console.warn('[location] failed:', err);
}
