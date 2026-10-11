import { View } from 'react-native';
import { colors, fonts } from '@/design/tokens';
import { CoveText } from './cove-ui';
import type { DateTimeFieldProps } from './date-time-field';

export function DateTimeField({ label, mode, value, onChange, disabled }: DateTimeFieldProps) {
  return <View style={{ gap: 6 }}>
    <CoveText kind="label">{label}</CoveText>
    <input aria-label={label} type={mode} value={value} disabled={disabled} onChange={event => onChange(event.target.value)} style={{ boxSizing: 'border-box', width: '100%', minHeight: 48, padding: '10px 14px', border: `1px solid ${colors.borderStrong}`, borderRadius: 10, background: colors.surface, color: colors.ink, fontFamily: fonts.regular, fontSize: 14, colorScheme: 'light' }} />
  </View>;
}
