import { useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { CalendarDays, Clock3 } from 'lucide-react-native';
import { colors } from '@/design/tokens';
import { CoveButton, CoveText } from './cove-ui';
import { MobileSheet } from './mobile-sheet';
import { localDay } from './task-ui';
import { formatTime12 } from '@/lib/time-format';

export type DateTimeFieldProps = {
  label: string;
  mode: 'date' | 'time';
  value: string;
  onChange: (value: string) => void;
  initialValue?: string;
  placeholder?: string;
  disabled?: boolean;
};

export function DateTimeField({ label, mode, value, onChange, initialValue, placeholder = 'Select date', disabled }: DateTimeFieldProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(new Date());
  const selection = () => {
    const raw = value || initialValue;
    const parsed = raw ? new Date(mode === 'date' ? `${raw}T12:00:00` : `2000-01-01T${raw}:00`) : new Date();
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  };
  const commit = (date: Date) => onChange(mode === 'date' ? localDay(date) : `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`);
  const Icon = mode === 'date' ? CalendarDays : Clock3;
  const display = !value ? placeholder : mode === 'date' ? selection().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : formatTime12(value);
  return <View style={s.container}>
    <CoveText kind="label">{label}</CoveText>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${display}`} accessibilityHint={`Opens the ${mode} picker`} accessibilityState={{ disabled }} disabled={disabled} onPress={() => {
      Keyboard.dismiss();
      const date = selection();
      if (Platform.OS === 'android') DateTimePickerAndroid.open({ value: date, mode, display: 'default', is24Hour: false, onValueChange: (_event, selected) => commit(selected) });
      else { setDraft(date); setOpen(true); }
    }} style={({ pressed }) => [s.input, pressed && { borderColor: colors.accent }, disabled && { opacity: 0.55 }]}>
      <CoveText color={value ? colors.ink : colors.subtle} style={{ flex: 1 }}>{display}</CoveText>
      <Icon size={18} color={colors.muted} />
    </Pressable>
    {open && <MobileSheet visible title={label} onClose={() => setOpen(false)}>
      <DateTimePicker value={draft} mode={mode} display="spinner" locale={mode === 'time' ? 'en-US' : undefined} themeVariant="light" textColor={colors.ink} accentColor={colors.accent} onValueChange={(_event, selected) => setDraft(selected)} />
      <CoveButton title="Done" onPress={() => { commit(draft); setOpen(false); }} />
    </MobileSheet>}
  </View>;
}

const s = StyleSheet.create({
  container: { gap: 6 },
  input: { minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderColor: colors.borderStrong, borderWidth: 1, borderRadius: 10 },
});
