import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Trash2 } from 'lucide-react-native';
import { useSession } from '@/contexts/session';
import { useReducedMotionPreference } from '@/lib/use-reduced-motion';
import { colors } from '@/design/tokens';
import { CoveButton, CoveText, Notice } from './cove-ui';

export function LogoutConfirmation({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { signOut } = useSession();
  const reducedMotion = useReducedMotionPreference();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const close = () => { if (!busy) { setError(''); onClose(); } };
  async function confirm() {
    if (busy) return;
    setBusy(true); setError('');
    try { await signOut(); } catch { setError('Could not sign out. Please try again.'); } finally { setBusy(false); }
  }
  return <Modal transparent visible={visible} animationType={reducedMotion ? 'none' : 'fade'} onRequestClose={close}>
    <SafeAreaView style={s.overlay}>
      <Pressable accessibilityRole="button" accessibilityLabel="Cancel sign out" disabled={busy} style={StyleSheet.absoluteFill} onPress={close} />
      <View accessibilityViewIsModal style={s.dialog}>
        <View style={s.badge}><Trash2 size={24} color={colors.danger} /></View>
        <CoveText kind="heading" style={s.center}>Sign Out</CoveText>
        <CoveText kind="small" color={colors.muted} style={s.center}>Are you sure you want to sign out of your account?</CoveText>
        {error && <Notice danger message={error} />}
        <View style={s.actions}>
          <CoveButton title="Sign Out" loading={busy} onPress={() => { void confirm(); }} style={s.danger} />
          <CoveButton title="Cancel" secondary disabled={busy} onPress={close} />
        </View>
      </View>
    </SafeAreaView>
  </Modal>;
}

const s = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: 'rgba(19,26,36,0.35)' },
  dialog: { width: '100%', maxWidth: 360, padding: 24, borderRadius: 24, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: 8 },
  badge: { alignSelf: 'center', width: 48, height: 48, borderRadius: 16, borderWidth: 1, borderColor: '#e9bdb9', backgroundColor: colors.dangerSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  center: { textAlign: 'center' },
  actions: { gap: 10, marginTop: 16 },
  danger: { backgroundColor: '#dc2626', borderRadius: 12 },
});
