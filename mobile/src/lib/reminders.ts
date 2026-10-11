import { Platform } from 'react-native';
import * as Notifications from './local-notifications';
import type { CalendarEvent } from './api';
import { addDays, expandOccurrences, wallClockToInstant } from './calendar';

// Expo Router loads route modules before mounting the app. Register native
// listeners from a mounted effect, rather than as a route-import side effect.
export function setupReminderPresentation() {
  Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldPlaySound: false, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }) });
  return () => Notifications.setNotificationHandler(null);
}
export async function enableReminders() {
  if (Platform.OS === 'web') throw new Error('Phone reminders are available in the native app.');
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('cove-events', { name: 'Cove event reminders', importance: Notifications.AndroidImportance.DEFAULT });
  const permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) throw new Error('Allow notifications in your phone settings to receive reminders.');
}

// Serialize refreshes so sign-out always clears any in-flight scheduling work.
let queue = Promise.resolve();
export function syncReminders(ownerId: string | null, events: CalendarEvent[]) {
  queue = queue.catch(() => { /* A failed OS operation must not block later synchronization. */ }).then(async () => {
    if (Platform.OS === 'web') return;
    const existing = await Notifications.getAllScheduledNotificationsAsync();
    const owned = existing.filter(item => item.content.data?.coveReminder === true);
    if (!ownerId) { await Promise.all(owned.map(item => Notifications.cancelScheduledNotificationAsync(item.identifier))); return; }
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    const now = new Date();
    const pending = events.filter(event => event.reminderMinutes != null).flatMap(event => expandOccurrences([event], addDays(now, -1), addDays(now, 31), event.timeZone)).flatMap(item => {
      const instant = wallClockToInstant(item.start, item.event.timeZone);
      const date = new Date(instant.getTime() - (item.event.reminderMinutes ?? 0) * 60000);
      return date > now ? [{ item, date, identifier: `cove-${ownerId}-${item.event.id}-${date.getTime()}` }] : [];
    }).sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, 60);
    const expected = new Set(pending.map(item => item.identifier));
    await Promise.all(owned.filter(item => !expected.has(item.identifier)).map(item => Notifications.cancelScheduledNotificationAsync(item.identifier)));
    for (const { item, date, identifier } of pending) {
      const previous = owned.find(notification => notification.identifier === identifier);
      if (previous?.content.body === item.event.title) continue;
      if (previous) await Notifications.cancelScheduledNotificationAsync(identifier);
      await Notifications.scheduleNotificationAsync({ identifier, content: { title: 'Cove reminder', body: item.event.title, data: { coveReminder: true, ownerId, eventId: item.event.id }, sound: false }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, ...(Platform.OS === 'android' ? { channelId: 'cove-events' } : {}) } });
    }
  });
  return queue;
}
