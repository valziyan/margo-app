import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Card, Field, Screen, T } from '@/components/ui';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { num } from '@/core/costing';
import { useAccount } from '@/data/account';
import { useBook } from '@/data/book';
import { useTheme } from '@/hooks/use-theme';

const CURRENCIES: [string, string][] = [
  ['₱', 'Philippine peso'], ['$', 'US dollar'], ['RM', 'Malaysian ringgit'], ['Rp', 'Indonesian rupiah'],
  ['฿', 'Thai baht'], ['₫', 'Vietnamese dong'], ['S$', 'Singapore dollar'], ['₹', 'Indian rupee'],
];

/** First run: shop name, currency and target margin, then start with examples or blank. */
export default function Welcome() {
  const t = useTheme();
  const { book, finishOnboarding } = useBook();
  const { businesses, activeId, deleteBusiness } = useAccount();
  // A business added from the switcher can be cancelled; the first one cannot.
  const canCancel = businesses.length > 1;
  const [shop, setShop] = useState(book.settings.shop);
  const [currency, setCurrency] = useState(book.settings.currency);
  const [margin, setMargin] = useState(String(book.settings.targetMargin));

  const start = (examples: boolean) => {
    finishOnboarding({ shop: shop.trim(), currency, targetMargin: Math.min(90, Math.max(5, num(margin) || 50)) }, examples);
    router.replace('/');
  };

  return (
    <Screen>
      <View style={{ gap: Spacing.sm, marginTop: Spacing.lg }}>
        <T kind="title">{canCancel ? 'Set up your new business' : 'Welcome to Margo'}</T>
        <T muted>Three quick questions, then you can price your first product.</T>
      </View>
      <Card style={{ gap: Spacing.lg }}>
        <Field label="Shop name" placeholder="e.g. Ate Lina's Kitchen" value={shop} onChangeText={setShop} />
        <View style={{ gap: Spacing.sm }}>
          <T kind="label">Currency</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm }}>
            {CURRENCIES.map(([sym, name]) => {
              const on = sym === currency;
              return (
                <Pressable
                  key={sym}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={name}
                  onPress={() => setCurrency(sym)}
                  style={{ borderRadius: Radius.pill, paddingVertical: 8, paddingHorizontal: 14, backgroundColor: on ? t.sky : t.field, borderWidth: 2, borderColor: on ? t.skyDeep : t.line }}>
                  <T style={{ fontFamily: Fonts.bodyBold, color: on ? t.navy : t.ink }}>{sym} {name}</T>
                </Pressable>
              );
            })}
          </View>
        </View>
        <Field
          label="Profit margin you aim for"
          hint="Most small food sellers aim for 40 to 60%."
          keyboardType="decimal-pad"
          value={margin}
          onChangeText={setMargin}
          suffix="%"
        />
      </Card>
      <Button title="Start with examples" onPress={() => start(true)} />
      <Button title="Start with a blank list" kind="secondary" onPress={() => start(false)} />
      {canCancel ? (
        <Button title="Cancel, don’t add it" kind="plain" onPress={() => deleteBusiness(activeId).catch((e) => console.warn('[margo] cancel failed', e))} />
      ) : null}
      <T kind="small" muted>You can change all of this later in Settings, and delete the examples any time.</T>
    </Screen>
  );
}
