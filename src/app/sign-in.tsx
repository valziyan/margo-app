import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { SignInButtons } from '@/components/sign-in-buttons';
import { Button, Card, Screen, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { signInWith, startAsGuest } from '@/lib/firebase';
import { showSignInError } from '@/lib/sign-in-error';

export default function SignIn() {
  const t = useTheme();
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      showSignInError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={{ gap: Spacing.sm, marginTop: Spacing.xxl }}>
        <T kind="title">Margo</T>
        <T kind="h2">Know your cost. Price with confidence.</T>
        <T muted>List your ingredients, see what each product costs, and get a price to charge. Add gas, labor and bills when you’re ready.</T>
      </View>
      <Card style={{ gap: Spacing.md }}>
        <Button title="Cost my first product" onPress={() => run(startAsGuest)} disabled={busy} />
        <T kind="small" muted>No account needed. You can sign in later and keep your recipes.</T>
      </Card>
      <Card style={{ gap: Spacing.md }}>
        <T kind="label">Already use Margo, or want your recipes on every phone?</T>
        <SignInButtons kind="secondary" onPick={(p) => run(() => signInWith(p))} disabled={busy} />
        {busy ? <ActivityIndicator color={t.accent} /> : null}
        <T kind="small" muted>Your data works offline and syncs when you’re back online.</T>
      </Card>
    </Screen>
  );
}
