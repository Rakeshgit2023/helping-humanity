import '../global.css';
// Registers the volunteer background-location task. Must load before anything else runs.
import '@/features/location/tasks/backgroundLocation.task';

import { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';

import { AppProviders } from '@/providers/AppProviders';
import { useAuthStore } from '@/store/authStore';

// Keep the Helping Humanity splash visible until the saved session is restored.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const restoreSession = useAuthStore((state) => state.restoreSession);
  const sessionReady = useAuthStore(
    (state) => state.status === 'authenticated' || state.status === 'unauthenticated',
  );

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  useEffect(() => {
    if (sessionReady) SplashScreen.hide();
  }, [sessionReady]);

  return (
    <AppProviders>
      {/* The app is light-only: dark icons on the light paper background, even in system dark mode. */}
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(protected)" />
        <Stack.Screen name="+not-found" />
      </Stack>
    </AppProviders>
  );
}
