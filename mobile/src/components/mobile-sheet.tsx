import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { colors } from '@/design/tokens';
import { CoveText } from './cove-ui';
import { dismissActiveDropdown, setActiveDropdown } from '@/lib/dropdown-state';
import { DropdownOverlayProvider } from './dropdown-overlay';
import { useReducedMotionPreference } from '@/lib/use-reduced-motion';

export function MobileSheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const reducedMotion = useReducedMotionPreference();
  const { height } = useWindowDimensions();
  const [present, setPresent] = useState(visible);
  const [sheetHeight, setSheetHeight] = useState(height);
  const progress = useRef(new Animated.Value(0)).current;
  const closing = useRef(false);
  const lastContent = useRef({ title, children });
  if (visible) lastContent.current = { title, children };
  const wasVisible = useRef(visible);
  useEffect(() => {
    closing.current = !visible;
    if (visible && !present) { progress.setValue(0); setPresent(true); return; }
    if (!present) return;
    if (reducedMotion) {
      progress.setValue(visible ? 1 : 0);
      if (!visible) { setPresent(false); lastContent.current = { title: '', children: null }; }
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: visible ? 1 : 0, duration: visible ? 280 : 220,
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic), useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished && closing.current) { setPresent(false); lastContent.current = { title: '', children: null }; }
    });
    return () => animation.stop();
  }, [visible, present, reducedMotion, progress]);
  useEffect(() => {
    if (wasVisible.current && !visible) setActiveDropdown(null);
    wasVisible.current = visible;
  }, [visible]);
  return <Modal visible={present} transparent hardwareAccelerated animationType="none" onRequestClose={() => { if (!dismissActiveDropdown()) onClose(); }}>
    <DropdownOverlayProvider><View style={s.overlay}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.backdrop, { opacity: progress }]} />
      <SafeAreaView style={s.overlay}>
      <KeyboardAvoidingView style={s.frame} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close panel" onPress={onClose} style={StyleSheet.absoluteFill} />
        <Animated.View accessibilityViewIsModal onLayout={event => setSheetHeight(event.nativeEvent.layout.height)} style={[s.sheet, { transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [sheetHeight, 0] }) }] }]}>
          <View style={s.header}>
            <CoveText kind="heading" style={{ flex: 1 }}>{visible ? title : lastContent.current.title}</CoveText>
            <Pressable accessibilityRole="button" accessibilityLabel="Close panel" onPress={onClose} style={s.close}><X size={22} color={colors.muted} /></Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>{visible ? children : lastContent.current.children}</ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </SafeAreaView></View></DropdownOverlayProvider>
  </Modal>;
}

const s = StyleSheet.create({
  overlay: { flex: 1 },
  backdrop: { backgroundColor: 'rgba(19,26,36,0.35)' },
  frame: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '90%', width: '100%', maxWidth: 620, alignSelf: 'center', backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8, minHeight: 64, borderBottomWidth: 1, borderColor: colors.border },
  close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 20, paddingBottom: 28, gap: 16 },
});
