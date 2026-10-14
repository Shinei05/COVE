import { Platform } from 'react-native';
import * as Notifications from './local-notifications';
import type { CalendarEvent } from './api';
import { planReminders } from './reminder-plan';
import { readReminderSettings, type ReminderSettings } from './push-device';

export const REMINDER_CHANNEL = 'cove-events-v2';
export function setupReminderPresentation() {
  Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }) });
  return () => Notifications.setNotificationHandler(null);
}
export async function enableReminders() {
  if (Platform.OS === 'web') throw new Error('Phone reminders are available in the native app.');
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, { name: 'Cove event reminders', importance: Notifications.AndroidImportance.HIGH, sound: 'default', vibrationPattern: [0, 250, 250, 250] });
  const permission = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  if (!permission.granted) throw new Error('Allow Cove notifications in your phone settings, then enable reminders again.');
}
export async function testReminder() {
  await enableReminders();
  await Notifications.scheduleNotificationAsync({ content: { title: 'Cove notifications are ready', body: 'Your event reminders will appear here.', sound: 'default' }, trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, ...(Platform.OS === 'android' ? { channelId: REMINDER_CHANNEL } : {}) } });
}

let queue = Promise.resolve();
export function syncReminders(ownerId: string | null, events: CalendarEvent[], preferences?: ReminderSettings) {
  queue = queue.catch(() => undefined).then(async () => {
    if (Platform.OS === 'web') return;
    const owned = (await Notifications.getAllScheduledNotificationsAsync()).filter(item => item.content.data?.coveReminder === true);
    const settings = ownerId ? preferences ?? await readReminderSettings(ownerId) : null;
    // One delivery method at a time prevents local + remote duplicates.
    if (!ownerId || !settings?.enabled || settings.mode === 'remote') {
      await Promise.all(owned.map(item => Notifications.cancelScheduledNotificationAsync(item.identifier)));
      return;
    }
    if (!(await Notifications.getPermissionsAsync()).granted) throw new Error('Notifications are blocked. Enable Cove notifications in phone settings.');
    if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, { name: 'Cove event reminders', importance: Notifications.AndroidImportance.HIGH, sound: 'default', vibrationPattern: [0, 250, 250, 250] });
    const now = new Date();
    const pending = planReminders(events.map(event => ({ ...event, reminderMinutes: event.reminderMinutes ?? null })), new Date(now.getTime() + 1000), new Date(now.getTime() + 31 * 86400000), settings).slice(0, 60);
    const expected = new Set(pending.map(item => `cove-${ownerId}-${item.eventId}-${item.phase}-${item.at.getTime()}`));
    await Promise.all(owned.filter(item => !expected.has(item.identifier)).map(item => Notifications.cancelScheduledNotificationAsync(item.identifier)));
    for (const item of pending) {
      const identifier = `cove-${ownerId}-${item.eventId}-${item.phase}-${item.at.getTime()}`;
      const data = { coveReminder: true, ownerId, eventId: item.eventId, occurrenceStart: item.occurrenceStart, baseStart: item.baseStart, phase: item.phase };
      const previous = owned.find(notification => notification.identifier === identifier);
      if (previous?.content.title === item.title && previous.content.body === item.body && previous.content.sound && JSON.stringify(previous.content.data) === JSON.stringify(data)) continue;
      if (previous) await Notifications.cancelScheduledNotificationAsync(identifier);
      await Notifications.scheduleNotificationAsync({ identifier, content: { title: item.title, body: item.body, data, sound: 'default' }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.at, ...(Platform.OS === 'android' ? { channelId: REMINDER_CHANNEL } : {}) } });
    }
  });
  return queue;
}

export async function clearPhoneNotifications() {
  await syncReminders(null, []);
  if (Platform.OS !== 'web') await Notifications.dismissAllNotificationsAsync();
}
