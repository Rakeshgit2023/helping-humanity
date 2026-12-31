import {
  AndroidImportance,
  AndroidNotificationVisibility,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
} from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * Chat alerts while the app is in the background: a normal phone notification.
 * (While it's open, the toast in useChatNotifications does the job.)
 */

const CHANNEL_ID = 'chat-messages';
let setupDone = false;

/** Create the Android "Chat messages" channel and ask for permission. Safe to call often. */
export async function setupChatAlerts(): Promise<void> {
  if (setupDone) return;
  setupDone = true;
  try {
    if (Platform.OS === 'android') {
      await setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Chat messages',
        importance: AndroidImportance.HIGH,
        sound: 'default',
        vibrationPattern: [0, 250],
        lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
      });
    }
    const { status } = await getPermissionsAsync();
    if (status !== 'granted') await requestPermissionsAsync();
  } catch {
    setupDone = false; // try again next time
  }
}

/**
 * Phone notification for a message that arrived while the app is in the background.
 * One notification per chat: a newer message replaces the older one.
 */
export async function notifyChatMessage(m: {
  requestId: string;
  title: string;
  sender: string;
  body: string;
  unread: number;
}): Promise<void> {
  try {
    await scheduleNotificationAsync({
      identifier: `chat-${m.requestId}`,
      content: {
        title: m.unread > 1 ? `${m.sender} · ${m.unread} new messages` : m.sender,
        subtitle: m.title, // iOS
        body: m.body.length > 160 ? `${m.body.slice(0, 157)}…` : m.body,
        sound: 'default',
        data: { chatRequestId: m.requestId },
      },
      trigger: Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null,
    });
  } catch {
    // No permission / notifications off: the unread badge still shows in the app.
  }
}
