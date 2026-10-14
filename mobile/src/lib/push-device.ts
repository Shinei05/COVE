import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { apiRequest } from './api';

const DEVICE_KEY = 'cove_push_device_v1';
type DeviceProof = { id: string; secret: string; ownerId: string; mayBeRegistered: boolean };
export type ReminderSettings = { enabled: boolean; starts: boolean; ends: boolean; mode: 'local' | 'remote' };
export const defaultReminderSettings: ReminderSettings = { enabled: false, starts: true, ends: false, mode: 'local' };
export const remotePushAvailable = Platform.OS !== 'web' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient && Constants.expoConfig?.extra?.remotePushEnabled === true;
const key = (ownerId: string) => `cove_reminders_${ownerId}`;
export async function readReminderSettings(ownerId: string): Promise<ReminderSettings> {
  if (Platform.OS === 'web') return defaultReminderSettings;
  const raw = await SecureStore.getItemAsync(key(ownerId));
  if (!raw) return defaultReminderSettings;
  try {
    const value = JSON.parse(raw);
    return { enabled: value.enabled === true, starts: value.starts !== false, ends: value.ends === true, mode: value.mode === 'remote' ? 'remote' : 'local' };
  } catch { return defaultReminderSettings; }
}
export async function storeReminderSettings(ownerId: string, settings: ReminderSettings) {
  if (Platform.OS !== 'web') await SecureStore.setItemAsync(key(ownerId), JSON.stringify(settings));
}
let deviceQueue: Promise<unknown> = Promise.resolve();
function serialized<T>(work: () => Promise<T>): Promise<T> {
  const next = deviceQueue.catch(() => undefined).then(work);
  deviceQueue = next;
  return next;
}
async function proof() {
  const raw = await SecureStore.getItemAsync(DEVICE_KEY);
  return raw ? JSON.parse(raw) as DeviceProof : null;
}
async function disableDevice() {
  if (Platform.OS === 'web') return;
  const saved = await proof();
  if (!saved?.mayBeRegistered) return;
  // Capability revocation works after JWT expiry. Do not finish remote
  // sign-out if revocation fails, because otherwise pushes could continue.
  await apiRequest('/notifications/disable', 'POST', { id: saved.id, secret: saved.secret });
  await SecureStore.setItemAsync(DEVICE_KEY, JSON.stringify({ ...saved, mayBeRegistered: false }));
}
export const revokeRemoteNotifications = () => serialized(disableDevice);

export function registerRemoteNotifications(ownerId: string, token: string, settings: ReminderSettings) {
  return serialized(async (): Promise<'local' | 'remote'> => {
    if (!settings.enabled || settings.mode === 'local') { await disableDevice(); return 'local'; }
    if (!remotePushAvailable) throw new Error('Remote push needs a rebuilt APK with Firebase/FCM configured. Choose phone scheduling for now.');
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) throw new Error('Rebuild Cove with its EAS project configuration to enable push notifications.');
    // Guard Expo Go before importing the remote token manager.
    const { getExpoPushTokenAsync } = await import('expo-notifications/build/getExpoPushTokenAsync');
    const pushToken = (await getExpoPushTokenAsync({ projectId })).data;
    const saved = await proof();
    const device: DeviceProof = saved ?? { id: Crypto.randomUUID(), secret: Array.from(await Crypto.getRandomBytesAsync(32), byte => byte.toString(16).padStart(2, '0')).join(''), ownerId, mayBeRegistered: false };
    // Save revocation proof before registration, including timeout outcomes.
    const pending = { ...device, ownerId, mayBeRegistered: true };
    await SecureStore.setItemAsync(DEVICE_KEY, JSON.stringify(pending));
    try {
      await apiRequest('/notifications/devices', 'POST', { id: device.id, secret: device.secret, token: pushToken, starts: settings.starts, ends: settings.ends }, token);
      return 'remote';
    } catch (error) {
      await disableDevice();
      throw error;
    }
  });
}
