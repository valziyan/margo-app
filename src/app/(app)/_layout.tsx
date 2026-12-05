import { Redirect, Stack, useSegments } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useAuth } from '@/data/auth';
import { BookProvider, useBook } from '@/data/book';
import { useTheme } from '@/hooks/use-theme';

function AppStack() {
  const { ready, onboarded } = useBook();
  const segments = useSegments();
  const t = useTheme();
  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.page }}>
        <ActivityIndicator color={t.accent} />
      </View>
    );
  }
  const onWelcome = segments.at(-1) === 'welcome';
  if (!onboarded && !onWelcome) return <Redirect href="/welcome" />;
  if (onboarded && onWelcome) return <Redirect href="/" />;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.page } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="welcome" options={{ gestureEnabled: false }} />
      <Stack.Screen name="recipe/[id]" />
      <Stack.Screen name="ingredient/[id]" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.9] }} />
    </Stack>
  );
}

export default function AppLayout() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <BookProvider uid={user.uid}>
      <AppStack />
    </BookProvider>
  );
}
