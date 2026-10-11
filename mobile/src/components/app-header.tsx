import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Clock3, LogOut } from 'lucide-react-native';
import { LogoutConfirmation } from './logout-confirmation';
import { colors, fonts } from '@/design/tokens';

export function AppHeader() {
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }).format(now);
  return <SafeAreaView edges={['top', 'left', 'right']} style={s.safe}>
    <View style={s.bar}>
      <View style={s.brand}><Image source={require('../../assets/images/cove-logo.png')} contentFit="contain" style={s.logo} accessibilityLabel="Cove logo" /><Text style={s.name}>Cove</Text></View>
      <View style={s.clock}><Clock3 size={14} color={colors.subtle} /><Text style={s.time}>{time}</Text></View>
      <Pressable accessibilityRole="button" accessibilityLabel="Sign out" onPress={() => setLogoutOpen(true)} style={({ pressed }) => [s.logout, pressed && { backgroundColor: colors.dangerSoft }]}><LogOut size={20} color={colors.danger} /></Pressable>
    </View>
    <LogoutConfirmation visible={logoutOpen} onClose={() => setLogoutOpen(false)} />
  </SafeAreaView>;
}

const s = StyleSheet.create({
  safe: { backgroundColor: colors.surface },
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderColor: colors.border, paddingHorizontal: 16 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 22, height: 22 },
  name: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  clock: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  time: { fontFamily: fonts.medium, fontSize: 12, color: colors.muted },
  logout: { width: 48, height: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
