import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { useFonts } from 'expo-font';
import { Poppins_400Regular } from '@expo-google-fonts/poppins/400Regular';
import { Poppins_500Medium } from '@expo-google-fonts/poppins/500Medium';
import { Poppins_600SemiBold } from '@expo-google-fonts/poppins/600SemiBold';
import { Poppins_700Bold } from '@expo-google-fonts/poppins/700Bold';
import { SessionProvider } from '@/contexts/session';
import { WorkspaceProvider } from '@/contexts/workspace';
import { colors } from '@/design/tokens';
import { setupReminderPresentation } from '@/lib/reminders';
import { useReducedMotionPreference } from '@/lib/use-reduced-motion';
import { DropdownOverlayProvider } from '@/components/dropdown-overlay';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

export default function RootLayout() {
  const reducedMotion = useReducedMotionPreference();
  const [fontsLoaded] = useFonts({ Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold });
  useEffect(() => {
    if (!fontsLoaded) return;
    return setupReminderPresentation();
  }, [fontsLoaded]);
  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: colors.canvas, justifyContent: 'center' }}><ActivityIndicator color={colors.accent} /></View>;
  return <GestureHandlerRootView style={{ flex: 1 }}><DropdownOverlayProvider><SessionProvider>
    <WorkspaceProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas }, animation: reducedMotion ? 'none' : 'fade', animationDuration: 200 }} />
    </WorkspaceProvider>
  </SessionProvider></DropdownOverlayProvider></GestureHandlerRootView>;
}
