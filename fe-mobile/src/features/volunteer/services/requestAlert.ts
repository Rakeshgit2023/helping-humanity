import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import {
  AndroidImportance,
  AndroidNotificationPriority,
  AndroidNotificationVisibility,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';
import { AppState, Platform, Vibration } from 'react-native';

import { STORAGE_KEYS } from '@/constants/config';
import { formatKm } from '@/features/request/hooks/useSearchState';
import { secureStorage } from '@/services/storage/secureStorage';

/**
 * Rings + vibrates the volunteer's phone when a new request arrives.
 *
 * - App open:        loops a ringtone and a vibration pattern until stop() (or 30s).
 * - App in background: shows a high-priority notification with sound + vibration.
 *
 * - App closed (swiped away): the volunteer's background location service checks for
 *   new requests every ~30s and calls notifyNewRequest() (see backgroundRequestCheck).
 *   A force-stopped app can't be reached; that would need server push notifications.
 */

const CHANNEL_ID = 'incoming-requests';
const MAX_RING_MS = 30_000; // don't ring forever if the volunteer is away
const VIBRATION_PATTERN = [0, 800, 600]; // wait, buzz, pause → repeated

let player: AudioPlayer | null = null;
let autoStop: ReturnType<typeof setTimeout> | null = null;
let setupDone = false;

// While the app is open we play our own ringtone, so the notification stays silent.
setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: false,
    shouldShowList: true,
  }),
});

/** Create the Android "New help requests" channel (loud, vibrates, shows on lock screen). */
export async function ensureRequestChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await setNotificationChannelAsync(CHANNEL_ID, {
    name: 'New help requests',
    importance: AndroidImportance.MAX,
    sound: 'default',
    vibrationPattern: [0, 800, 400, 800, 400, 800],
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
    bypassDnd: true,
  });
}

/** Ask for notification permission and create the Android channel. Safe to call often. */
export async function setupRequestAlerts(): Promise<void> {
  if (setupDone) return;
  setupDone = true;
  try {
    await ensureRequestChannel();
    const { status } = await getPermissionsAsync();
    if (status !== 'granted') await requestPermissionsAsync();
    // Ring even when the iPhone's silent switch is on — this is an emergency alert.
    await setAudioModeAsync({ playsInSilentMode: true });
  } catch {
    setupDone = false; // try again next time
  }
}

const MAX_REMEMBERED = 25;

/** Ids already notified, shared by the live socket path and the background check. */
async function loadAlerted(): Promise<string[]> {
  try {
    const raw = await secureStorage.getItem(STORAGE_KEYS.alertedRequests);
    const ids: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

async function remember(id: string, alerted: string[]) {
  const next = [id, ...alerted.filter((x) => x !== id)].slice(0, MAX_REMEMBERED);
  await secureStorage.setItem(STORAGE_KEYS.alertedRequests, JSON.stringify(next)).catch(() => {});
}

let ledger: Promise<unknown> = Promise.resolve();

/** The volunteer already saw this request (pop-up in the open app): never notify for it later. */
function markAlerted(id: string) {
  ledger = ledger.then(async () => remember(id, await loadAlerted())).catch(() => {});
}

/**
 * Show the "new request" notification (sound + vibration) once per request.
 * Socket event and background check can both see the same request; only the first rings.
 * Returns true if a notification was shown.
 */
export function notifyNewRequest(request: {
  id: string;
  title: string;
  address?: string | null;
  distanceKm?: number | null;
}): Promise<boolean> {
  const run = ledger.then(async () => {
    const alerted = await loadAlerted();
    if (alerted.includes(request.id)) return false;
    await remember(request.id, alerted);

    const away = request.distanceKm != null ? `${formatKm(request.distanceKm)} away` : null;
    const where = [away, request.address].filter(Boolean).join(' · ');
    const body = `${request.title}\n${where ? `${where}\n` : ''}Tap to accept or decline.`;

    try {
      await scheduleNotificationAsync({
        identifier: `request-${request.id}`,
        content: {
          title: '🚨 Someone nearby needs help',
          body,
          sound: 'default',
          vibrate: [0, 800, 400, 800, 400, 800],
          priority: AndroidNotificationPriority.MAX,
          data: { requestId: request.id },
        },
        trigger: Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null,
      });
      return true;
    } catch {
      return false;
    }
  });
  ledger = run.catch(() => {});
  return run;
}

/** Start ringing for a new request. Calling it again while ringing does nothing. */
export function startRequestAlert(request: { id: string; title: string; address?: string | null }) {
  if (AppState.currentState !== 'active') {
    void notifyNewRequest(request);
    return; // the notification rings and vibrates; the OS won't let us loop audio here
  }

  markAlerted(request.id); // seen in the pop-up: don't ring again once the app is closed
  if (player) return; // already ringing

  Vibration.vibrate(VIBRATION_PATTERN, true);
  try {
    player = createAudioPlayer(require('../../../../assets/sounds/ringtone.wav'));
    player.loop = true;
    player.volume = 1; // full player volume (the phone's own volume still applies)
    player.play();
  } catch {
    player = null; // no sound, but the vibration still runs
  }
  autoStop = setTimeout(stopRequestAlert, MAX_RING_MS);
}

/** Stop the ringtone and vibration (Accept / Decline / Later / pop-up closed). */
export function stopRequestAlert() {
  Vibration.cancel();
  if (autoStop) clearTimeout(autoStop);
  autoStop = null;
  if (player) {
    try {
      player.pause();
      player.remove();
    } catch {
      // already released
    }
    player = null;
  }
}
