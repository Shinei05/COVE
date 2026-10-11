import { Tabs } from 'expo-router';
import { BottomNavigation } from '@/components/bottom-navigation';
import { Easing, View } from 'react-native';
import { AppHeader } from '@/components/app-header';
import { colors } from '@/design/tokens';
import { useReducedMotionPreference } from '@/lib/use-reduced-motion';

export default function TabsLayout() {
  const reducedMotion = useReducedMotionPreference();
  return <View style={{ flex: 1 }}><AppHeader /><Tabs tabBar={props => <BottomNavigation {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.canvas }, animation: reducedMotion ? 'none' : 'fade', transitionSpec: { animation: 'timing', config: { duration: reducedMotion ? 0 : 200, easing: Easing.out(Easing.cubic) } } }}>
    <Tabs.Screen name="home" options={{ title: 'Dashboard' }} />
    <Tabs.Screen name="calendar" options={{ title: 'Calendar' }} />
    <Tabs.Screen name="boards" options={{ title: 'Boards' }} />
    <Tabs.Screen name="notes" options={{ title: 'Notes' }} />
    <Tabs.Screen name="bookmarks" options={{ title: 'Bookmarks' }} />
    <Tabs.Screen name="library" options={{ title: 'Library' }} />
    <Tabs.Screen name="account" options={{ title: 'Settings' }} />
  </Tabs></View>;
}
