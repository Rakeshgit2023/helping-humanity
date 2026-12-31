import {
  AndroidImportance,
  AndroidNotificationVisibility,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
} from 'expo-notifications';
import { AppState, Platform } from 'react-native';


const CHANNEL_ID = 'request-updates';
let channelReady: Promise<void> | null = null;

/** Android channel for "your volunteer accepted / started / finished" style updates. */
function ensureChannel() {
  if (Platform.OS !== 'android') return Promise.resolve();
  channelReady ??= setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Request updates',
    description: 'When someone accepts, starts or finishes your request',
    importance: AndroidImportance.HIGH,
    sound: 'default',
    vibrationPattern: [0, 200, 120, 200],
    lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
  })
    .then(() => undefined)
    .catch(() => {
      channelReady = null; // try again next time
    });
  return channelReady;
}

/**
 * Tell the person about something that happened to their request while the app is in
 * the background, as a phone notification. Tapping it opens `route`.
 */
export interface UpdateNotice {
  title: string;
  body?: string;
  /** Same key = same story: replaces the older phone notification instead of piling up. */
  key?: string;
  /** Screen to open when the notification is tapped. */
  route?: string;
}

export function notifyUpdate(update: UpdateNotice) {
  const { route, ...t } = update;
  // App open: no pop-up. The screen already shows the new state (status pill, progress
  // bar, volunteer row), and in-app pop-ups covered buttons and the chat box.
  if (AppState.currentState === 'active') return;
  void (async () => {
    try {
      await ensureChannel();
      await scheduleNotificationAsync({
        // Same story (key) → replaces the older notification instead of piling up.
        ...(t.key && { identifier: t.key }),
        content: {
          title: t.title,
          body: t.body,
          sound: 'default',
          data: route ? { route } : {},
        },
        trigger: Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null,
      });
    } catch {
      // Notifications off / not supported (web): the app shows the new state when opened.
    }
  })();
}
