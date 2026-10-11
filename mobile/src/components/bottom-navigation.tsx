import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Tabs } from 'expo-router';
import { Keyboard, Pressable, ScrollView, View } from 'react-native';
import { Bookmark, CalendarDays, FolderOpen, KanbanSquare, LayoutDashboard, NotebookPen, Settings, type LucideIcon } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CoveText } from './cove-ui';
import { colors } from '@/design/tokens';
import { useReducedMotionPreference } from '@/lib/use-reduced-motion';

const icons: Record<string, LucideIcon> = { home: LayoutDashboard, calendar: CalendarDays, boards: KanbanSquare, notes: NotebookPen, bookmarks: Bookmark, library: FolderOpen, account: Settings };
type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];
export function BottomNavigation({ state, descriptors, navigation }: BottomTabBarProps) {
  const reducedMotion = useReducedMotionPreference();
  const previousIndex = useRef(state.index);
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollView>(null);
  const [width, setWidth] = useState(0);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  useEffect(() => { const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true)); const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false)); return () => { show.remove(); hide.remove(); }; }, []);
  const itemWidth = Math.max(72, (width - insets.left - insets.right) / state.routes.length);
  useEffect(() => {
    const changed = previousIndex.current !== state.index;
    previousIndex.current = state.index;
    scroll.current?.scrollTo({ x: Math.max(0, state.index * itemWidth - (width - itemWidth) / 2), animated: changed && !reducedMotion });
  }, [state.index, itemWidth, width, keyboardOpen, reducedMotion]);
  if (keyboardOpen) return null;
  return <View onLayout={event => setWidth(event.nativeEvent.layout.width)} style={{ backgroundColor: colors.surface, borderTopWidth: 1, borderColor: colors.border, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right }}>
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ minWidth: '100%' }}>
      {state.routes.map((route, index) => {
        const active = index === state.index, options = descriptors[route.key].options, Icon = icons[route.name] ?? LayoutDashboard;
        const title = options.title ?? route.name;
        return <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={title} accessibilityState={{ selected: active }} onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })} onPress={() => { const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true }); if (!active && !event.defaultPrevented) navigation.navigate(route.name, route.params); }} style={{ width: itemWidth, minHeight: 64, alignItems: 'center', justifyContent: 'center', gap: 4, borderTopWidth: 2, borderColor: active ? colors.accent : 'transparent' }}><Icon size={21} color={active ? colors.accent : colors.muted} /><CoveText kind="small" color={active ? colors.accent : colors.muted} style={{ fontSize: 10 }}>{title}</CoveText></Pressable>;
      })}
    </ScrollView>
  </View>;
}
