import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { QueryClientProvider } from '@tanstack/react-query';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { usePushNotifications } from '@/hooks/use-push-notifications';
import { queryClient } from '@/lib/api/query-client';
import { SessionProvider } from '@/lib/session/session-context';

SplashScreen.preventAutoHideAsync();

/**
 * Push notifications are wired at the ROOT, not inside the authenticated
 * area: a notification can arrive while the app is closed, and its tap
 * has to be handled the moment the app wakes — which is before any
 * screen (and therefore before the signed-in area) has mounted.
 */
const PushNotifications = () => {
  usePushNotifications();
  return null;
};

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <PushNotifications />
          <AnimatedSplashOverlay />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(app)" />
            <Stack.Screen name="sos" options={{ presentation: 'modal', headerShown: true }} />
          </Stack>
        </ThemeProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}
