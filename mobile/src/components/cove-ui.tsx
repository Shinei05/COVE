import type { ReactNode, RefObject } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { colors, fonts } from '@/design/tokens';

export function CoveText({ children, kind = 'body', color, style, numberOfLines }: { children: ReactNode; kind?: 'title' | 'heading' | 'body' | 'small' | 'label'; color?: string; style?: object; numberOfLines?: number }) {
  const styles = {
    title: { fontFamily: fonts.semibold, fontSize: 26, lineHeight: 34 },
    heading: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 25 },
    body: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 22 },
    small: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 19 },
    label: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 20 },
  };
  return <Text numberOfLines={numberOfLines} style={[styles[kind], { color: color ?? colors.ink }, style]}>{children}</Text>;
}

export function Screen({ children, scroll = true, safeBottom = true, safeTop = true, scrollRef, contentStyle, refreshing, onRefresh }: { children: ReactNode; scroll?: boolean; safeBottom?: boolean; safeTop?: boolean; scrollRef?: RefObject<ScrollView | null>; contentStyle?: ViewStyle; refreshing?: boolean; onRefresh?: () => void }) {
  return <SafeAreaView style={s.safe} edges={[...(safeTop ? ['top' as const] : []), 'left', 'right', ...(safeBottom ? ['bottom' as const] : [])]}>
    {scroll ? <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" refreshControl={onRefresh ? <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} tintColor={colors.accent} /> : undefined} contentContainerStyle={[s.content, contentStyle]}>{children}</ScrollView> : <View style={[s.content, { flex: 1 }, contentStyle]}>{children}</View>}
  </SafeAreaView>;
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return <View style={[s.brand, compact && { gap: 9 }]}>
    <View style={s.brandMark}><Image source={require('../../assets/images/cove-logo.png')} contentFit="contain" style={{ width: compact ? 24 : 28, height: compact ? 24 : 28 }} accessibilityLabel="Cove logo" /></View>
    <CoveText kind={compact ? 'heading' : 'title'}>Cove</CoveText>
  </View>;
}

export function CoveButton({ title, onPress, secondary = false, disabled = false, loading = false, style }: { title: string; onPress: () => void; secondary?: boolean; disabled?: boolean; loading?: boolean; style?: ViewStyle }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || loading }} disabled={disabled || loading} onPress={onPress} style={({ pressed }) => [s.button, secondary ? s.secondary : s.primary, (disabled || loading) && { opacity: 0.55 }, pressed && { opacity: 0.8 }, style]}>
    {loading ? <ActivityIndicator color={secondary ? colors.accent : colors.surface} /> : <CoveText kind="label" color={secondary ? colors.accent : colors.surface}>{title}</CoveText>}
  </Pressable>;
}

export function CoveField({ label, rightAction, ...props }: TextInputProps & { label: string; rightAction?: { label: string; icon: ReactNode; onPress: () => void } }) {
  return <View style={{ gap: 6 }}>
    <CoveText kind="label">{label}</CoveText>
    <View>
      <TextInput {...props} placeholderTextColor={colors.subtle} style={[s.input, rightAction && { paddingRight: 54 }, props.multiline && { minHeight: 112, textAlignVertical: 'top' }, props.style]} />
      {rightAction ? <Pressable accessibilityRole="button" accessibilityLabel={rightAction.label} onPress={rightAction.onPress} style={s.inputAction}>{rightAction.icon}</Pressable> : null}
    </View>
  </View>;
}

export function Notice({ message, danger = false }: { message: string; danger?: boolean }) {
  return <View style={[s.notice, { backgroundColor: danger ? colors.dangerSoft : colors.accentSoft, borderColor: danger ? colors.danger : colors.accent }]}>
    <CoveText kind="small" color={danger ? colors.danger : colors.accent}>{message}</CoveText>
  </View>;
}

export function Section({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.section, style]}>{children}</View>;
}

export function LoadingView() {
  return <View style={s.loading}><ActivityIndicator color={colors.accent} /><CoveText kind="small" color={colors.muted}>Loading Cove…</CoveText></View>;
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  content: { width: '100%', maxWidth: 620, alignSelf: 'center', padding: 20, paddingBottom: 34, gap: 18 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandMark: { width: 42, height: 42, borderRadius: 12, borderWidth: 1, borderColor: '#c7d9f5', backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  button: { minHeight: 48, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  primary: { backgroundColor: colors.accent },
  secondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  input: { backgroundColor: colors.surface, borderColor: colors.borderStrong, borderWidth: 1, borderRadius: 10, minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, color: colors.ink, fontFamily: fonts.regular, fontSize: 14 },
  inputAction: { position: 'absolute', right: 4, top: 0, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  notice: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
  section: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 14, padding: 16, gap: 12 },
  loading: { flex: 1, backgroundColor: colors.canvas, alignItems: 'center', justifyContent: 'center', gap: 12 },
});
