import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { SignInButtons } from '@/components/sign-in-buttons';
import { Button, Card, LinkRow, Row, Screen, T } from '@/components/ui';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { currencyOf } from '@/core/currency';
import type { ThemeChoice } from '@/core/types';
import { useAccount } from '@/data/account';
import { useAuth, useIsGuest } from '@/data/auth';
import { useBook } from '@/data/book';
import { keepGuestWork } from '@/data/guest';
import { useTheme } from '@/hooks/use-theme';
import { signOut, type Provider } from '@/lib/firebase';
import { reportError } from '@/lib/report';
import { showSignInError } from '@/lib/sign-in-error';

import { Initial } from '../businesses';

const THEMES: [ThemeChoice, string][] = [['light', 'Light'], ['dark', 'Dark'], ['system', 'Auto']];

export default function SettingsScreen() {
  const { user } = useAuth();
  const guest = useIsGuest();
  const [signingIn, setSigningIn] = useState(false);
  const { book } = useBook();
  const { theme, setTheme, businesses, activeId, switchTo, deleteBusiness } = useAccount();
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const s = book.settings;
  const c = currencyOf(s.currency);
  const t = useTheme();

  const keep = async (provider: Provider) => {
    setSigningIn(true);
    try {
      await keepGuestWork(provider);
    } catch (e) {
      showSignInError(e);
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <Screen>
      <T kind="title">Settings</T>

      {guest ? (
        <Card style={{ gap: Spacing.md }}>
          <T kind="h2">Keep your recipes</T>
          <T muted>You’re using Margo without an account. If you delete the app or lose this phone, your recipes are gone. Sign in to keep them.</T>
          <SignInButtons onPick={keep} disabled={signingIn} />
        </Card>
      ) : null}

      <Card style={{ gap: 0 }}>
        <T kind="h2">{s.shop || 'Your business'}</T>
        <T kind="small" muted style={{ marginBottom: Spacing.sm }}>These are for the business that is open now.</T>
        <LinkRow title="Gas, wages and bills" note="Shared across your products" onPress={() => router.push('/costs')} />
        <LinkRow title="Business and prices" note={`${c.name}, ${s.targetMargin}% target margin`} onPress={() => router.push('/pricing')} />
        <LinkRow title="Where you sell" note={s.channels.map((x) => x.name).join(', ')} onPress={() => router.push('/channels')} />
      </Card>

      <Card style={{ gap: Spacing.md }}>
        <T kind="h2">Your businesses</T>
        <T kind="small" muted>Each business has its own costs, ingredients and recipes.</T>
        {businesses.map((b) => {
          const on = b.id === activeId;
          const asking = confirmDel === b.id;
          return (
            <View key={b.id} style={{ gap: Spacing.sm }}>
              <Row style={{ gap: Spacing.md }}>
                <Initial name={b.name} on={on} />
                <View style={{ flex: 1 }}>
                  <T kind="label">{b.name}</T>
                  <T kind="small" muted>{on ? 'Open now' : b.onboarded ? '' : 'Setup not finished'}</T>
                </View>
                {!on ? <Button small kind="secondary" title="Open" onPress={() => switchTo(b.id)} /> : null}
                {businesses.length > 1 ? (
                  <Button small kind="secondary" title="Delete" onPress={() => setConfirmDel(asking ? null : b.id)} />
                ) : null}
              </Row>
              {asking ? (
                <View style={{ gap: Spacing.sm, padding: Spacing.md, borderRadius: Radius.md, backgroundColor: t.badBg }}>
                  <T kind="small">Delete {b.name} with all its ingredients, recipes and combos? This can’t be undone.</T>
                  <Row style={{ gap: Spacing.sm }}>
                    <Button small kind="danger" title="Delete it" onPress={() => { setConfirmDel(null); deleteBusiness(b.id).catch((e) => reportError('delete business failed', e)); }} />
                    <Button small kind="secondary" title="Keep it" onPress={() => setConfirmDel(null)} />
                  </Row>
                </View>
              ) : null}
            </View>
          );
        })}
        <Button kind="secondary" title="+ Add a business" onPress={() => router.push('/business-new')} />
      </Card>

      <Card style={{ gap: Spacing.md }}>
        <T kind="h2">Appearance</T>
        <View style={{ flexDirection: 'row', gap: Spacing.sm, backgroundColor: t.field, borderRadius: Radius.md, padding: 4 }}>
          {THEMES.map(([key, label]) => {
            const on = theme === key;
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => setTheme(key)}
                style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: Radius.sm, backgroundColor: on ? t.ink : 'transparent' }}>
                <T style={{ fontFamily: Fonts.bodyBlack, color: on ? t.card : t.ink }}>{label}</T>
              </Pressable>
            );
          })}
        </View>
        <T kind="small" muted>Light is the default. Auto follows your phone’s dark mode setting.</T>
      </Card>

      <Card style={{ gap: Spacing.md }}>
        <T kind="h2">Account</T>
        <T muted>{guest ? 'No account yet' : (user?.email ?? 'Signed in')}</T>
        {/* A guest who signs out can never get back in, so they only get to delete. */}
        {guest ? null : <Button kind="secondary" title="Sign out" onPress={signOut} />}
        <Button kind="plain" title={guest ? 'Delete my data' : 'Delete my account'} onPress={() => router.push('/delete-account')} />
      </Card>
    </Screen>
  );
}
