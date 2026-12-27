import { router } from 'expo-router';
import { useState } from 'react';

import { CurrencyList } from '@/components/currency-list';
import { useUndo } from '@/components/undo';
import { BackBar, Button, Card, Choices, NumField, Screen, Stat, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { convertBook, currencyOf, hasTooBig, multiplier, quotePair, rateLooksWrong } from '@/core/currency';
import { useBook } from '@/data/book';
import { useTheme } from '@/hooks/use-theme';
import { price } from '@/lib/format';

/** Changes the open business's currency, converting its amounts at a rate the person enters. */
export default function CurrencyScreen() {
  const t = useTheme();
  const undo = useUndo();
  const { book, replaceBook, saveSettings } = useBook();
  const [from] = useState(currencyOf(book.settings.currency));
  const [to, setTo] = useState<string | null>(null);
  const [how, setHow] = useState<'convert' | 'keep'>('convert');
  const [rate, setRate] = useState(0);
  const [tried, setTried] = useState(false);

  if (!to) {
    return (
      <Screen>
        <BackBar to="Back" title="Currency" onPress={() => router.back()} />
        <T muted>This is for the business that is open now. Each of your businesses can use its own currency.</T>
        <CurrencyList value={from.code} onPick={(code) => (code === from.code ? router.back() : setTo(code))} />
      </Screen>
    );
  }

  const next = currencyOf(to);
  const pair = quotePair(from.code, next.code);
  const times = rate > 0 ? multiplier(from.code, next.code, rate) : 0;
  const after = times ? convertBook(book, next.code, times) : null;
  const tooBig = !!after && hasTooBig(after);
  const samples = [
    ...book.recipes.filter((r) => r.price > 0).slice(0, 2).map((r) => ({ name: r.name || 'Untitled recipe', was: r.price, now: after?.recipes.find((x) => x.id === r.id)?.price })),
    ...book.ingredients.filter((i) => i.price > 0).slice(0, 2).map((i) => ({ name: i.name, was: i.price, now: after?.ingredients.find((x) => x.id === i.id)?.price })),
  ];

  const apply = () => {
    setTried(true);
    if (how === 'convert') {
      if (!after || tooBig) return;
      replaceBook(after);
      undo.show(`Prices are now in ${next.name}`, () => replaceBook(book));
    } else {
      const { currency, roundTo } = book.settings;
      saveSettings({ currency: next.code, roundTo: next.roundTo });
      undo.show(`Now using ${next.name}`, () => saveSettings({ currency, roundTo }));
    }
    router.back();
  };

  return (
    <Screen>
      <BackBar to="All currencies" title={`Change to ${next.name}`} onPress={() => { setTo(null); setRate(0); setTried(false); }} />
      <Card style={{ gap: Spacing.md }}>
        <T kind="label">What should happen to your prices?</T>
        <Choices
          label="What should happen to your prices?"
          options={[{ key: 'convert', label: 'Convert them' }, { key: 'keep', label: 'Keep the numbers' }]}
          value={how}
          onChange={setHow}
        />
        {how === 'convert' ? (
          <>
            <NumField
              label={`How many ${pair.quote} is 1 ${pair.base}?`}
              hint="Use today’s rate from your bank or a money changer."
              prefix={`1 ${pair.base} =`}
              suffix={pair.quote}
              value={rate}
              onChange={setRate}
              error={tried && !rate ? 'Enter the exchange rate.' : tooBig ? 'At this rate, one of your prices is too big for Margo. Check the rate.' : null}
            />
            {rateLooksWrong(from.code, next.code, rate) ? (
              <T kind="small" style={{ color: t.low }}>That rate looks unusual. Check it before you continue.</T>
            ) : null}
            {after ? samples.map((x, i) => <Stat key={i} label={x.name} value={`${price(x.was, from.code)} → ${price(x.now ?? 0, next.code)}`} />) : null}
            <T kind="small" muted>This changes every ingredient, recipe, combo and business cost in {book.settings.shop || 'this business'}.</T>
          </>
        ) : (
          <T kind="small" muted>Only the sign changes, so {price(150, from.code)} becomes {price(150, next.code)}. Pick this if your numbers are already in {next.name}.</T>
        )}
      </Card>
      <Button title={how === 'convert' ? `Convert to ${next.code}` : `Switch to ${next.code}`} onPress={apply} />
    </Screen>
  );
}
