import {
  AndroidImportance,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
} from 'expo-notifications';
import { AppState, Platform } from 'react-native';

const CHANNEL_ID = 'request-updates';
let asked = false;

/**
 * Requester: ask once for notification permission, so we can tell them when their
 * volunteer finished while the app is in the background. Called when someone accepts.
 */
export async function ensureUpdatesPermission(): Promise<void> {
  if (asked) return;
  asked = true;
  try {
    if (Platform.OS === 'android') {
      await setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Updates on your requests',
        importance: AndroidImportance.HIGH,
        sound: 'default',
      });
    }
    const { status } = await getPermissionsAsync();
    if (status !== 'granted') await requestPermissionsAsync();
  } catch {
    asked = false; // try again next time
  }
}

/**
 * "Vikram finished — check the work and rate it". Only when the app isn't on screen:
 * in the open app the WorkDonePopup says it instead.
 */
export async function notifyWorkDone(
  /** "Vikram" or "Vikram & Meena". */
  who: string,
  requestId: string,
  isTeam = false,
): Promise<void> {
  if (AppState.currentState === 'active') return;
  try {
    const { status } = await getPermissionsAsync();
    if (status !== 'granted') return;
    await scheduleNotificationAsync({
      identifier: `work-done-${requestId}`,
      content: {
        title: `✅ ${who} ${isTeam ? 'have' : 'has'} completed the work`,
        body: 'Check the proof photos and rate their help.',
        sound: 'default',
        data: { requestId, kind: 'work-done' },
      },
      trigger: Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null,
    });
  } catch {
    // A missed notification must never break the event handler.
  }
}
