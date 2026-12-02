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

/**
 * Rings + vibrates the volunteer's phone when a new request arrives.
 *
 * - App open:        loops a ringtone and a vibration pattern until stop() (or 30s).
 * - App in background: shows a high-priority notification with sound + vibration.
 *
 * A fully closed app can't be reached this way: that needs push notifications
 * sent by the backend.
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

/** Ask for notification permission and create the Android channel. Safe to call often. */
export async function setupRequestAlerts(): Promise<void> {
  if (setupDone) return;
  setupDone = true;
  try {
    if (Platform.OS === 'android') {
      await setNotificationChannelAsync(CHANNEL_ID, {
        name: 'New help requests',
        importance: AndroidImportance.MAX,
        sound: 'default',
        vibrationPattern: [0, 800, 400, 800, 400, 800],
        lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
        bypassDnd: true,
      });
    }
    const { status } = await getPermissionsAsync();
    if (status !== 'granted') await requestPermissionsAsync();
    // Ring even when the iPhone's silent switch is on — this is an emergency alert.
    await setAudioModeAsync({ playsInSilentMode: true });
  } catch {
    setupDone = false; // try again next time
  }
}

/** Start ringing for a new request. Calling it again while ringing does nothing. */
export function startRequestAlert(request: { id: string; title: string; address?: string | null }) {
  if (AppState.currentState !== 'active') {
    void scheduleNotificationAsync({
      content: {
        title: '🚨 New help request nearby',
        body: request.address ? `${request.title} · ${request.address}` : request.title,
        sound: 'default',
        priority: AndroidNotificationPriority.MAX,
        data: { requestId: request.id },
      },
      trigger: Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null,
    }).catch(() => {});
    return; // the notification rings and vibrates; the OS won't let us loop audio here
  }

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
