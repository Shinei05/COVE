import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, ChevronDown, ChevronUp } from 'lucide-react-native';
import { colors } from '@/design/tokens';
import { closeDropdown, setActiveDropdown, useActiveDropdown } from '@/lib/dropdown-state';
import { CoveButton, CoveField, CoveText } from './cove-ui';
import { useDropdownOverlay } from '@/lib/dropdown-overlay-context';
import { placeDropdown, type OverlayFrame } from '@/lib/dropdown-placement';

export type DropdownOption = { id: string; name: string; color?: string };
type DropdownProps = { label: string; options: DropdownOption[]; values: string[]; onChange: (ids: string[]) => void; multiple?: boolean; disabled?: boolean; placeholder?: string };

export function Dropdown({ label, options, values, onChange, multiple = false, disabled = false, placeholder = 'Choose an option' }: DropdownProps) {
  const id = useId();
  const open = useActiveDropdown() === id;
  const [query, setQuery] = useState('');
  const trigger = useRef<View>(null);
  const [anchor, setAnchor] = useState<OverlayFrame | null>(null);
  const [keyboardTop, setKeyboardTop] = useState<number | undefined>();
  const { frame, show, hide } = useDropdownOverlay();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const measureAnchor = useCallback(() => {
    trigger.current?.measureInWindow((x, y, width, height) => {
      if (!trigger.current || !width || !height) return;
      setAnchor(previous => previous?.x === x && previous.y === y && previous.width === width && previous.height === height ? previous : { x, y, width, height });
    });
  }, []);
  useLayoutEffect(() => { if (open) measureAnchor(); }, [open, window.width, window.height, measureAnchor]);
  useFocusEffect(useCallback(() => () => closeDropdown(id), [id]));
  useEffect(() => () => hide(id), [hide, id]);
  useEffect(() => {
    if (!open) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { Keyboard.dismiss(); closeDropdown(id); return true; });
    return () => subscription.remove();
  }, [open, id]);
  useEffect(() => {
    if (!open) return;
    const shown = Keyboard.addListener('keyboardDidShow', event => { setKeyboardTop(event.endCoordinates.screenY); measureAnchor(); });
    const hidden = Keyboard.addListener('keyboardDidHide', () => { setKeyboardTop(undefined); measureAnchor(); });
    return () => { shown.remove(); hidden.remove(); };
  }, [open, measureAnchor]);
  const selected = options.filter(option => values.includes(option.id));
  const summary = selected.length > 2 ? `${selected.length} selected` : selected.map(option => option.name).join(', ') || placeholder;
  const filtered = useMemo(() => options.filter(option => option.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())), [options, query]);
  const Chevron = open ? ChevronUp : ChevronDown;
  const dismiss = useCallback(() => { Keyboard.dismiss(); closeDropdown(id); }, [id]);
  const desiredHeight = Math.min(360, Math.min(filtered.length || 1, 5) * Math.max(48, 22 * window.fontScale + 24) + (options.length > 8 ? 90 : 0) + (multiple ? 48 : 0) + 2);
  const placement = useMemo(() => anchor ? placeDropdown(anchor, frame, desiredHeight, insets.top, insets.bottom, keyboardTop) : null, [anchor, frame, desiredHeight, insets.top, insets.bottom, keyboardTop]);
  const menu = useMemo(() => placement ? <>
    <Pressable accessibilityRole="button" accessibilityLabel={`Close ${label} dropdown`} onPress={dismiss} style={StyleSheet.absoluteFill} />
    <View accessibilityViewIsModal style={[s.menu, placement]}>
      {options.length > 8 ? <View style={{ padding: 8 }}><CoveField label={`Search ${label.toLocaleLowerCase()}`} value={query} onChangeText={setQuery} placeholder="Search options" autoCorrect={false} /></View> : null}
      <ScrollView style={{ maxHeight: 240, flexShrink: 1 }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
        {filtered.map(option => {
          const checked = values.includes(option.id);
          return <Pressable key={option.id} accessibilityRole={multiple ? 'checkbox' : 'radio'} accessibilityLabel={option.name} accessibilityState={{ checked, disabled }} disabled={disabled} onPress={() => {
            onChange(multiple ? checked ? values.filter(value => value !== option.id) : [...values, option.id] : [option.id]);
            if (!multiple) { Keyboard.dismiss(); closeDropdown(id); }
          }} style={({ pressed }) => [s.option, checked && { backgroundColor: colors.accentSoft }, pressed && { opacity: 0.75 }]}>
            {option.color ? <View style={[s.dot, { backgroundColor: option.color }]} /> : null}
            <CoveText style={{ flex: 1 }}>{option.name}</CoveText>
            <View style={[s.indicator, multiple && s.checkbox, multiple && checked && { backgroundColor: colors.accent, borderColor: colors.accent }]}>{checked ? <Check size={17} color={multiple ? colors.surface : colors.accent} /> : null}</View>
          </Pressable>;
        })}
        {!filtered.length ? <CoveText kind="small" color={colors.muted} style={{ padding: 14 }}>{options.length ? 'No matching options.' : 'No options available.'}</CoveText> : null}
      </ScrollView>
      {multiple ? <CoveButton secondary title="Done" onPress={dismiss} style={{ borderWidth: 0, borderTopWidth: 1, borderRadius: 0, flexShrink: 0 }} /> : null}
    </View>
  </> : null, [placement, label, dismiss, options.length, query, filtered, values, multiple, disabled, onChange, id]);
  useLayoutEffect(() => { if (open && menu) show(id, menu); else hide(id); }, [open, menu, show, hide, id]);
  return <View style={{ gap: 6 }}>
    <CoveText kind="label">{label}</CoveText>
    <Pressable ref={trigger} collapsable={false} onLayout={() => { if (open) measureAnchor(); }} accessibilityRole="combobox" accessibilityLabel={`${label}: ${summary}`} accessibilityHint={multiple ? 'Choose one or more options' : 'Choose an option'} accessibilityState={{ expanded: open, disabled }} disabled={disabled} onPress={() => {
      Keyboard.dismiss(); setQuery(''); setKeyboardTop(undefined);
      if (open) closeDropdown(id);
      else trigger.current?.measureInWindow((x, y, width, height) => {
        if (!trigger.current || !width || !height) return;
        setAnchor({ x, y, width, height }); setActiveDropdown(id);
      });
    }} style={({ pressed }) => [s.trigger, open && { borderColor: colors.accent }, disabled && { opacity: 0.55 }, pressed && { backgroundColor: colors.surfaceAlt }]}>
      {!multiple && selected[0]?.color ? <View style={[s.dot, { backgroundColor: selected[0].color }]} /> : null}
      <CoveText style={{ flex: 1 }} color={selected.length ? colors.ink : colors.muted}>{summary}</CoveText>
      <Chevron size={20} color={colors.muted} />
    </Pressable>
  </View>;
}

const s = StyleSheet.create({
  trigger: { minHeight: 48, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  menu: { position: 'absolute', borderWidth: 1, borderColor: colors.border, borderRadius: 10, backgroundColor: colors.surface, overflow: 'hidden', elevation: 8, boxShadow: '0 4px 16px rgba(19,26,36,0.16)' },
  option: { minHeight: 48, paddingHorizontal: 12, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  indicator: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  checkbox: { borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 5 },
});
