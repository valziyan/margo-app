import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { CurrencyList } from '@/components/currency-list';
import { Sheet } from '@/components/sheet';
import { Button, Card, Choices, Field, NumField, Screen, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { COMMON_CODES, CURRENCIES, currencyOf, startingRates } from '@/core/currency';
import { DEFAULT_SETTINGS } from '@/core/seed';
import { useAccount } from '@/data/account';
import { useBook } from '@/data/book';
import { marginWords } from '@/lib/format';
import { reportError } from '@/lib/report';

/** First run: shop name, currency and target margin, then start with examples or blank. */
export default function Welcome() {
  const { book, finishOnboarding } = useBook();
  const { businesses, activeId, deleteBusiness } = useAccount();
  // A business added from the switcher can be cancelled; the first one cannot.
  const canCancel = businesses.length > 1;
  const [shop, setShop] = useState(book.settings.shop);
  const [currency, setCurrency] = useState(currencyOf(book.settings.currency).code);
  const [picking, setPicking] = useState(false);
  const shown = CURRENCIES.filter((c) => COMMON_CODES.includes(c.code) || c.code === currency);
  const [margin, setMargin] = useState(book.settings.targetMargin);

  const start = (examples: boolean) => {
    // Gas, wage and rent amounts only make sense in their own currency, so start again when it changes.
    const rates = currency === book.settings.currency ? {} : startingRates(currency, DEFAULT_SETTINGS);
    finishOnboarding({ ...rates, shop: shop.trim(), currency, targetMargin: margin }, examples);
    router.replace('/');
  };

  return (
    <Screen>
      <View style={{ gap: Spacing.sm, marginTop: Spacing.lg }}>
        <T kind="title">{canCancel ? 'Set up your new business' : 'Welcome to Margo'}</T>
        <T muted>Three quick questions, then you can price your first product.</T>
      </View>
      <Card style={{ gap: Spacing.lg }}>
        <Field label="Shop name" maxLength={60} placeholder="e.g. Ate Lina's Kitchen" value={shop} onChangeText={setShop} />
        <View style={{ gap: Spacing.sm }}>
          <T kind="label">Currency</T>
          <Choices
            label="Currency"
            options={shown.map((c) => ({ key: c.code, label: c.symbol === c.code ? c.name : `${c.symbol} ${c.name}`, name: c.name }))}
            value={currency}
            onChange={setCurrency}
          />
          <Button small kind="plain" title={`More currencies (${CURRENCIES.length}) ›`} onPress={() => setPicking(true)} />
        </View>
        <NumField
          label="Profit margin you aim for"
          hint={`${marginWords(margin, currency)} Most small food sellers aim for 40 to 60%.`}
          suffix="%"
          required
          min={5}
          max={90}
          maxNote="90% is the most Margo can use. Costs need the rest."
          value={margin}
          onChange={setMargin}
        />
      </Card>
      <Button title="Start with examples" onPress={() => start(true)} />
      <Button title="Start with a blank list" kind="secondary" onPress={() => start(false)} />
      {canCancel ? (
        <Button title="Cancel, don’t add it" kind="plain" onPress={() => deleteBusiness(activeId).catch((e) => reportError('cancel business failed', e))} />
      ) : null}
      <T kind="small" muted>You can change all of this later in Settings, and delete the examples any time.</T>
      {picking ? (
        <Sheet title="Choose a currency" onClose={() => setPicking(false)}>
          <CurrencyList value={currency} onPick={(code) => { setCurrency(code); setPicking(false); }} />
        </Sheet>
      ) : null}
    </Screen>
  );
}
