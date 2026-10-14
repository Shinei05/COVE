import { useEffect } from 'react';
import { router } from 'expo-router';
import { Platform } from 'react-native';
import * as Notifications from './local-notifications';
import type { NotificationResponse } from 'expo-notifications/build/Notifications.types';

export function useNotificationNavigation(ownerId?: string) {
  useEffect(() => {
    if (!ownerId || Platform.OS === 'web') return;
    function open(response: NotificationResponse) {
      const data = response.notification.request.content.data;
      if (data?.coveReminder !== true || data.ownerId !== ownerId || typeof data.eventId !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(data.eventId)) return;
      const occurrenceStart = typeof data.occurrenceStart === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(data.occurrenceStart) ? data.occurrenceStart : undefined;
      const baseStart = typeof data.baseStart === 'string' && data.baseStart.length <= 40 ? data.baseStart : undefined;
      Notifications.clearLastNotificationResponse();
      router.push({ pathname: '/(app)/event/[id]', params: { id: data.eventId, occurrenceStart, baseStart } });
    }
    const listener = Notifications.addNotificationResponseReceivedListener(open);
    const initial = Notifications.getLastNotificationResponse();
    if (initial) open(initial);
    return () => listener.remove();
  }, [ownerId]);
}
