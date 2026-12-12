import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import type { Medication, Person } from './model';
import { formatTime, reminderGroups } from './schedule';

/** Local reminders work on iOS and Android. Browsers only support push from a server, so the web app has none. */
export const remindersSupported = Platform.OS === 'ios' || Platform.OS === 'android';

const CHANNEL_ID = 'dose-reminders';
/** iOS keeps at most 64 pending local notifications per app. */
const MAX_SCHEDULED = 60;

let handlerSet = false;

export function configureReminderHandling(): void {
  if (!remindersSupported || handlerSet) return;
  handlerSet = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** Asks for permission if needed. Returns whether reminders can be shown. */
export async function requestReminderPermission(): Promise<boolean> {
  if (!remindersSupported) return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Medicine reminders',
      importance: AndroidImportance.HIGH,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/** Cancels every scheduled reminder, e.g. when someone signs out. */
export async function clearReminders(): Promise<void> {
  if (remindersSupported) await Notifications.cancelAllScheduledNotificationsAsync();
}

/**
 * Replaces every scheduled reminder with one per dose time (per weekday where schedules differ),
 * listing whose medicines are due. Called whenever medicines, people or settings change.
 */
export async function syncReminders(meds: Medication[], people: Person[], enabled: boolean): Promise<number> {
  if (!remindersSupported) return 0;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!enabled) return 0;
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return 0;

  const groups = reminderGroups(meds, people).slice(0, MAX_SCHEDULED);
  for (const group of groups) {
    const [hour, minute] = group.time.split(':').map(Number);
    const trigger: Notifications.NotificationTriggerInput =
      group.weekday === null
        ? { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: CHANNEL_ID }
        : {
            type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
            weekday: group.weekday,
            hour,
            minute,
            channelId: CHANNEL_ID,
          };
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `${formatTime(group.time)} medicines`,
        body: group.lines.join('\n'),
        data: { url: '/' },
      },
      trigger,
    });
  }
  return groups.length;
}
