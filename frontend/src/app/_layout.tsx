import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts, OpenSans_400Regular, OpenSans_600SemiBold, OpenSans_700Bold } from '@expo-google-fonts/open-sans';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { GlobalToastOverlay } from '@/components/Motion';
import { SessionProvider, useSession } from '@/services/session';
import { useEffect } from 'react';

SplashScreen.preventAutoHideAsync();

function Routes() {
  const { account, ready, miniAppOpen } = useSession();
  if (!ready) return null;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!miniAppOpen}>
        <Stack.Screen name="sber" />
      </Stack.Protected>
      <Stack.Protected guard={miniAppOpen && !!account}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="profile/[id]" />
        <Stack.Screen name="trials" />
        <Stack.Screen name="streak" />
        <Stack.Screen name="achievements" />
        <Stack.Screen name="admin" />
      </Stack.Protected>
      <Stack.Protected guard={miniAppOpen && !account}>
        <Stack.Screen name="login" />
      </Stack.Protected>
    </Stack>
  );
}

export default function TabLayout() {
  const [loaded, error] = useFonts({
    OpenSans_400Regular,
    OpenSans_600SemiBold,
    OpenSans_700Bold,
  });

  useEffect(() => {
    if (loaded || error) {
      SplashScreen.hideAsync();
    }
  }, [loaded, error]);
  if (!loaded && !error) return null;

  return (
    <ThemeProvider value={DefaultTheme}>
      <AnimatedSplashOverlay />
      <SessionProvider>
        <Routes />
        <GlobalToastOverlay />
      </SessionProvider>
    </ThemeProvider>
  );
}
