import AsyncStorage from '@react-native-async-storage/async-storage';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/useColorScheme';
import { useEffect, useState } from 'react';
import { Colors } from '../constants/Colors';
import { InstanceProvider } from '../contexts/InstanceContext';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [loaded] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const token = await AsyncStorage.getItem('@auth');
        setLoggedIn(!!token);
      } catch (e) {
        setLoggedIn(false);
      }
    })();
  }, []);

  if (!loaded || loggedIn === null) {
    return null; // Pode exibir splash default
  }

  const MyLightTheme = {
    ...DefaultTheme,
    colors: { ...DefaultTheme.colors, ...Colors.light },
  } as const;

  const MyDarkTheme = {
    ...DarkTheme,
    colors: { ...DarkTheme.colors, ...Colors.dark },
  } as const;

  return (
    <InstanceProvider>
      <ThemeProvider value={colorScheme === 'dark' ? MyDarkTheme : MyLightTheme}>
        <Stack initialRouteName={loggedIn ? '(tabs)' : 'login'}>
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="chat/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="contacts" options={{ headerShown: false }} />
          <Stack.Screen name="contact/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="+not-found" />
        </Stack>
        <StatusBar style="auto" />
      </ThemeProvider>
    </InstanceProvider>
  );
}
