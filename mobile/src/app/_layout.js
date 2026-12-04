import { useCallback, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { AuthProvider } from '../providers/AuthProvider';
import { LogoScreen } from '../components/LogoScreen';
import { colors } from '../lib/theme';

// Keep the native splash screen up until our in-app logo screen is ready to take over.
// Expo's docs say to call this at the top of the file (not inside a component), without awaiting.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [showLogo, setShowLogo] = useState(true);
  const hideLogo = useCallback(() => setShowLogo(false), []);

  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="business/[id]" options={{ title: '' }} />
        <Stack.Screen name="chat/[id]" options={{ title: 'Chat' }} />
      </Stack>
      {showLogo ? <LogoScreen onDone={hideLogo} /> : null}
    </AuthProvider>
  );
}
