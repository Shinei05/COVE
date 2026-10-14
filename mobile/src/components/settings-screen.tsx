import { useAction } from '@/lib/use-action';
import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Bell, CalendarDays, CheckCircle2, ChevronRight, Eye, EyeOff, LockKeyhole, Palette, ShieldAlert, UserRound } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { CoveButton, CoveField, CoveText, Notice, Screen, Section } from './cove-ui';
import { Choices, Toggle } from './page-ui';
import { PageTop } from './task-ui';
import { MobileSheet } from './mobile-sheet';
import { ActivityCalendar } from './activity-calendar';
import { useSession } from '@/contexts/session';
import { useWorkspace } from '@/contexts/workspace';
import { useWorkspaceFocus } from '@/lib/use-workspace-focus';
import { colors } from '@/design/tokens';
import { timeZones } from '@/lib/calendar';
import { remotePushAvailable } from '@/lib/push-device';
import { testReminder } from '@/lib/reminders';

type Panel = 'profile' | 'calendar' | 'password' | 'verify' | 'notifications';
export function SettingsScreen() {
  const { user, updateProfile, reloadUser } = useSession();
  const { request, refresh, loading, notificationSettings, configureNotifications, reminderError } = useWorkspace();
  useWorkspaceFocus();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [zone, setZone] = useState('UTC');
  const [weekStart, setWeekStart] = useState('1');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [visible, setVisible] = useState(false);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [message, setMessage] = useState('');
  const task = useAction();
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown(value => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  function clearSensitive() { setCurrent(''); setNext(''); setConfirm(''); setVisible(false); setCode(''); setDevCode(''); }
  function open(value: Panel) {
    clearSensitive(); task.setError(''); setMessage(''); setSent(false);
    setName(user?.name ?? ''); setEmail(user?.email ?? ''); setZone(user?.timeZone ?? 'UTC'); setWeekStart(String(user?.weekStartsOn ?? 1)); setPanel(value);
  }
  function close() { if (!task.busy) { clearSensitive(); setPanel(null); task.setError(''); } }
  const eye = { label: visible ? 'Hide passwords' : 'Show passwords', icon: visible ? <EyeOff size={19} color={colors.muted} /> : <Eye size={19} color={colors.muted} />, onPress: () => setVisible(!visible) };
  const titles = { profile: 'Edit profile', calendar: 'Calendar preferences', password: 'Change password', verify: 'Verify your email', notifications: 'Notifications' };
  return <Screen safeTop={false} safeBottom={false} refreshing={loading} onRefresh={() => { void refresh(); }}>
    <PageTop showBrand={false} title="Settings" subtitle="Your account and workspace preferences." />
    {message && <Notice message={message} />}
    <Section>
      <View style={s.identity}><View style={s.avatar}><UserRound size={24} color={colors.accent} /></View><View style={{ flex: 1, gap: 4 }}><CoveText kind="heading">{user?.name}</CoveText><CoveText kind="small" color={colors.muted}>{user?.email}</CoveText></View></View>
      {user?.emailVerified ? <View style={s.verified}><CheckCircle2 size={17} color={colors.ok} /><CoveText kind="small" color={colors.ok}>Email verified</CoveText></View> : <Pressable accessibilityRole="button" accessibilityLabel="Email not verified. Verify now" onPress={() => open('verify')} style={s.warning}><ShieldAlert size={22} color={colors.warn} /><View style={{ flex: 1, gap: 4 }}><CoveText kind="label" color={colors.warn}>Email not verified</CoveText><CoveText kind="small" color={colors.warn}>Verify {user?.email} to confirm your email address.</CoveText><CoveText kind="label" color={colors.warn}>Verify now</CoveText></View><ChevronRight size={18} color={colors.warn} /></Pressable>}
    </Section>
    <Section style={{ gap: 0, paddingVertical: 0 }}>
      <SettingRow icon={UserRound} title="Profile" detail="Name and email address" onPress={() => open('profile')} />
      <SettingRow icon={LockKeyhole} title="Password" detail="Update your account password" onPress={() => open('password')} divider />
      <SettingRow icon={Bell} title="Notifications" detail={notificationSettings.enabled ? 'Event reminders are enabled' : 'Enable event reminders on this phone'} onPress={() => open('notifications')} divider />
      <SettingRow icon={CalendarDays} title="Calendar preferences" detail={`${(user?.timeZone ?? 'UTC').replace(/_/g, ' ')} · Week starts ${user?.weekStartsOn === 0 ? 'Sunday' : 'Monday'}`} onPress={() => open('calendar')} divider />
      <View style={[s.row, s.divider]}><Palette size={21} color={colors.muted} /><View style={{ flex: 1 }}><CoveText kind="label">Appearance</CoveText><CoveText kind="small" color={colors.muted}>Harbor · Light</CoveText></View></View>
    </Section>
    <ActivityCalendar />
    <MobileSheet visible={panel !== null} title={panel ? titles[panel] : ''} onClose={close}>
      {panel === 'notifications' && <>
        {message && <Notice message={message} />}
        <CoveText color={colors.muted}>Get reminders while Cove is closed. Choose the advance reminder in each event.</CoveText>
        <View pointerEvents={task.busy ? 'none' : 'auto'} style={{ opacity: task.busy ? 0.6 : 1 }}>
          <Toggle label="Event notifications" value={notificationSettings.enabled} onChange={enabled => { void task.run(async () => { await configureNotifications({ ...notificationSettings, enabled }); }); }} />
          <Toggle label="Notify when an event starts" value={notificationSettings.starts} onChange={starts => { void task.run(async () => { await configureNotifications({ ...notificationSettings, starts }); }); }} />
          <Toggle label="Notify when an event ends" value={notificationSettings.ends} onChange={ends => { void task.run(async () => { await configureNotifications({ ...notificationSettings, ends }); }); }} />
        </View>
        {remotePushAvailable && <Choices label="Delivery" value={notificationSettings.mode} disabled={task.busy} options={[{ id: 'local', name: 'Scheduled on this phone' }, { id: 'remote', name: 'Push notifications' }]} onChange={mode => { void task.run(async () => { await configureNotifications({ ...notificationSettings, mode: mode as 'local' | 'remote' }); }); }} />}
        <CoveText kind="small" color={colors.muted}>{notificationSettings.mode === 'remote' ? 'Push reminders stay updated when events change on the web. An internet connection is required.' : 'Phone reminders work offline after scheduling. Open Cove after changing events on the web to update them.'}</CoveText>
        {reminderError && <Notice danger message={reminderError} />}
        <CoveButton title="Send test notification" loading={task.busy} onPress={() => { void task.run(async () => { await testReminder(); setMessage('A test notification will arrive in about five seconds.'); }); }} />
        <CoveButton secondary title="Open phone notification settings" disabled={task.busy} onPress={() => { void Linking.openSettings(); }} />
      </>}
      {panel === 'profile' && <>
        <CoveField label="Name" value={name} onChangeText={setName} maxLength={80} editable={!task.busy} />
        <CoveField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={254} editable={!task.busy} />
        <CoveText kind="small" color={colors.muted}>Changing your email requires verifying the new address.</CoveText>
        <CoveButton title="Save profile" loading={task.busy} onPress={() => { void task.run(async () => { if (!name.trim() || !email.trim()) throw new Error('Name and email are required.'); await updateProfile({ name: name.trim(), email: email.trim() }); setPanel(null); setMessage('Profile saved.'); }); }} />
      </>}
      {panel === 'calendar' && <>
        <CoveText kind="small" color={colors.muted}>These preferences also apply to Cove on the web.</CoveText>
        <Choices label="Time zone" value={zone} options={[...new Set([...timeZones, zone])].map(item => ({ id: item, name: item.replace(/_/g, ' ') }))} onChange={setZone} disabled={task.busy} />
        <Choices label="Week starts on" value={weekStart} onChange={setWeekStart} options={[{ id: '0', name: 'Sunday' }, { id: '1', name: 'Monday' }]} disabled={task.busy} />
        <CoveButton title="Save preferences" loading={task.busy} onPress={() => { void task.run(async () => { await updateProfile({ timeZone: zone, weekStartsOn: Number(weekStart) as 0 | 1 }); setPanel(null); setMessage('Calendar preferences saved.'); }); }} />
      </>}
      {panel === 'password' && <>
        <CoveText kind="small" color={colors.muted}>Use at least 8 characters, with uppercase and lowercase letters and a number. Choose a password you do not use elsewhere.</CoveText>
        <CoveField label="Current password" value={current} onChangeText={setCurrent} secureTextEntry={!visible} rightAction={eye} autoCapitalize="none" autoCorrect={false} maxLength={128} editable={!task.busy} />
        <CoveField label="New password" value={next} onChangeText={setNext} secureTextEntry={!visible} rightAction={eye} autoCapitalize="none" autoCorrect={false} maxLength={128} editable={!task.busy} />
        <CoveField label="Confirm new password" value={confirm} onChangeText={setConfirm} secureTextEntry={!visible} rightAction={eye} autoCapitalize="none" autoCorrect={false} maxLength={128} editable={!task.busy} />
        <CoveButton title="Change password" loading={task.busy} onPress={() => { void task.run(async () => { if (!current) throw new Error('Enter your current password.'); if (next.length < 8) throw new Error('Use at least 8 characters.'); if (!/[a-z]/.test(next) || !/[A-Z]/.test(next) || !/[0-9]/.test(next)) throw new Error('Include uppercase and lowercase letters and a number.'); if (next !== confirm) throw new Error('The new passwords do not match.'); await request('/auth/change-password', 'POST', { currentPassword: current, newPassword: next }); clearSensitive(); setPanel(null); setMessage('Password changed.'); }); }} />
      </>}
      {panel === 'verify' && <>
        <CoveText color={colors.muted}>{sent ? `Enter the six-digit code sent to ${user?.email}.` : `Send a verification code to ${user?.email}.`}</CoveText>
        {__DEV__ && devCode && <Notice message={`Development code: ${devCode}`} />}
        {sent && <><CoveField label="Verification code" keyboardType="number-pad" textContentType="oneTimeCode" value={code} onChangeText={value => setCode(value.replace(/[^0-9]/g, ''))} maxLength={6} editable={!task.busy} /><CoveButton title="Verify email" loading={task.busy} disabled={code.length !== 6} onPress={() => { void task.run(async () => { if (!/^\d{6}$/.test(code)) throw new Error('Enter a six-digit code.'); await request('/auth/verify-email', 'POST', { code }); await reloadUser(); clearSensitive(); setPanel(null); setMessage('Email verified.'); }); }} /></>}
        <CoveButton secondary={sent} title={cooldown ? `Resend in ${cooldown}s` : sent ? 'Resend code' : 'Send verification code'} disabled={cooldown > 0} loading={task.busy} onPress={() => { void task.run(async () => { const result = await request<{ devCode?: string }>('/auth/send-verification', 'POST', {}); setSent(true); setCooldown(30); setDevCode(__DEV__ ? result.devCode ?? '' : ''); }); }} />
      </>}
      {task.error && <Notice danger message={task.error} />}
    </MobileSheet>
  </Screen>;
}

function SettingRow({ icon: Icon, title, detail, onPress, divider }: { icon: LucideIcon; title: string; detail: string; onPress: () => void; divider?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${detail}`} onPress={onPress} style={[s.row, divider && s.divider]}><Icon size={21} color={colors.muted} /><View style={{ flex: 1, gap: 3 }}><CoveText kind="label">{title}</CoveText><CoveText kind="small" color={colors.muted}>{detail}</CoveText></View><ChevronRight size={18} color={colors.subtle} /></Pressable>;
}
const s = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  warning: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12, backgroundColor: colors.warnSoft, borderWidth: 1, borderColor: '#e8c690', borderRadius: 10 },
  verified: { flexDirection: 'row', gap: 6, alignItems: 'center', alignSelf: 'flex-start', backgroundColor: colors.okSoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16, minHeight: 72 },
  divider: { borderTopWidth: 1, borderColor: colors.border },
});
