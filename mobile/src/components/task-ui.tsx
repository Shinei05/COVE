import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowLeft, ChevronRight, UserRound } from 'lucide-react-native';
import { Brand, CoveText, Section } from './cove-ui';
import { colors } from '@/design/tokens';
import type { Board, Card } from '@/lib/api';

export function PageTop({ title, subtitle, back = false, profile = false, showBrand = true }: { title: string; subtitle?: string; back?: boolean; profile?: boolean; showBrand?: boolean }) {
  return <View style={{ gap: 12 }}>
    {(back || showBrand || profile) && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      {back ? <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}><ArrowLeft size={21} color={colors.ink} /></Pressable> : showBrand ? <Brand compact /> : null}
      {profile && <Pressable accessibilityRole="button" accessibilityLabel="Profile" onPress={() => router.push('/(app)/profile')} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}><UserRound size={20} color={colors.muted} /></Pressable>}
    </View>}
    <View style={{ gap: 2 }}>
      <CoveText kind="title">{title}</CoveText>
      {subtitle ? <CoveText kind="small" color={colors.muted}>{subtitle}</CoveText> : null}
    </View>
  </View>;
}

export function CardRow({ card, board }: { card: Card; board?: Board }) {
  return <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/(app)/card/[id]', params: { id: card.id } })}>
    <Section style={{ flexDirection: 'row', alignItems: 'center', minHeight: 80, gap: 12 }}>
      <View style={{ flex: 1, gap: 3 }}>
        <CoveText kind="label" style={card.completed ? { textDecorationLine: 'line-through', color: colors.subtle } : undefined}>{card.title}</CoveText>
        <CoveText kind="small" color={card.dueDate && card.dueDate < localDay() && !card.completed ? colors.danger : colors.muted}>
          {board?.name ? `${board.name} · ` : ''}{card.dueDate ? `Due ${card.dueDate}` : 'No due date'}{card.completed ? ' · Done' : ''}
        </CoveText>
      </View>
      <ChevronRight size={18} color={colors.subtle} />
    </Section>
  </Pressable>;
}

export function localDay(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
