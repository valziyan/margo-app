import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';

import { Button, Card, Screen, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { appleSignInAvailable, signInForTests, signInWithApple, signInWithGoogle, usingEmulator } from '@/lib/firebase';
import { reportError } from '@/lib/report';

export default function SignIn() {
  const t = useTheme();
  const scheme = useColorScheme();
  const [busy, setBusy] = useState(false);
  const [apple, setApple] = useState(false);

  useEffect(() => {
    Promise.resolve(appleSignInAvailable()).then((v) => setApple(!!v));
  }, []);

  const run = async (fn: () => Promise<boolean>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      reportError('sign in failed', e);
      Alert.alert("Couldn't sign in", e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={{ gap: Spacing.sm, marginTop: Spacing.xxl }}>
        <T kind="title">Margo</T>
        <T kind="h2">Know your cost. Price with confidence.</T>
        <T muted>Work out what each product really costs, including gas, labor and bills, and get a price that makes a profit.</T>
      </View>
      <Card style={{ gap: Spacing.md }}>
        <T kind="label">Sign in to save your recipes to your account</T>
        <Button title="Continue with Google" onPress={() => run(signInWithGoogle)} disabled={busy} />
        {usingEmulator ? <Button kind="secondary" title="Test sign-in" onPress={() => run(signInForTests)} disabled={busy} /> : null}
        {apple ? (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={scheme === 'dark' ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            cornerRadius={Radius.pill}
            style={{ height: 50 }}
            onPress={() => run(signInWithApple)}
          />
        ) : null}
        {busy ? <ActivityIndicator color={t.accent} /> : null}
        <T kind="small" muted>Your data works offline and syncs when you’re back online.</T>
      </Card>
    </Screen>
  );
}
