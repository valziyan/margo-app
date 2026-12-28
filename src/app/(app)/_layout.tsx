import { Redirect, Stack, useSegments } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useAuth } from '@/data/auth';
import { UndoProvider } from '@/components/undo';
import { AccountProvider, useAccount } from '@/data/account';
import { BookProvider, useBook } from '@/data/book';
import { useTheme } from '@/hooks/use-theme';

function Loading() {
  const t = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.page }}>
      <ActivityIndicator color={t.accent} />
    </View>
  );
}

/** Opens the active business. Switching businesses remounts it with fresh lists. */
function ActiveBusiness({ uid }: { uid: string }) {
  const { ready, activeId } = useAccount();
  if (!ready) return <Loading />;
  return (
    <BookProvider key={activeId} uid={uid} businessId={activeId}>
      <AppStack />
    </BookProvider>
  );
}

function AppStack() {
  const { ready, onboarded } = useBook();
  const segments = useSegments();
  const t = useTheme();
  if (!ready) return <Loading />;
  const onWelcome = segments.at(-1) === 'welcome';
  if (!onboarded && !onWelcome) return <Redirect href="/welcome" />;
  if (onboarded && onWelcome) return <Redirect href="/" />;
  return (
    <UndoProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.page } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="welcome" options={{ gestureEnabled: false }} />
        <Stack.Screen name="recipe/[id]" />
        <Stack.Screen name="ingredient/[id]" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.9] }} />
        <Stack.Screen name="businesses" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.6, 0.9] }} />
        <Stack.Screen name="business-new" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.7] }} />
        <Stack.Screen name="cost/[id]" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.9] }} />
        <Stack.Screen name="channel/[id]" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.7] }} />
      </Stack>
    </UndoProvider>
  );
}

export default function AppLayout() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <AccountProvider key={user.uid} uid={user.uid}>
      <ActiveBusiness uid={user.uid} />
    </AccountProvider>
  );
}
