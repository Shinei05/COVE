import { Redirect, Stack } from 'expo-router';
import { LoadingView } from '@/components/cove-ui';
import { useSession } from '@/contexts/session';
import { Platform } from 'react-native';
import { colors } from '@/design/tokens';
import { useReducedMotionPreference } from '@/lib/use-reduced-motion';
import { useNotificationNavigation } from '@/lib/use-notification-navigation';

export default function AuthenticatedLayout() {
  const reducedMotion = useReducedMotionPreference();
  const { loading, user } = useSession();
  useNotificationNavigation(user?.onboarded ? user.id : undefined);
  if (loading) return <LoadingView />;
  if (!user) return <Redirect href="/sign-in" />;
  if (!user.onboarded) return <Redirect href="/intro" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas }, animation: reducedMotion ? 'none' : Platform.OS === 'ios' ? 'simple_push' : 'slide_from_right', animationDuration: 240 }} />;
}
