import { router } from 'expo-router';
import { useState } from 'react';

import { BackBar, Button, Card, LinkRow, NumField, Screen, Switchable, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import type { BusinessCost, Settings } from '@/core/types';
import { useBook } from '@/data/book';
import { SalesQuestion } from '@/components/sales-question';
import { knowsSales, perDay } from '@/core/costing';
import { useAutosave } from '@/hooks/use-autosave';
import { price } from '@/lib/format';

const PER: Record<BusinessCost['type'], string> = { month: 'per month', batch: 'per batch', piece: 'per piece', pct: 'of the price' };

type Rates = Pick<Settings, 'lpgPrice' | 'lpgHours' | 'wageDay' | 'wageHours' | 'monthlyUnits' | 'openDays' | 'salesKnown'>;

/** What it costs to run the business: gas, wages, and bills shared across every product. */
export default function Costs() {
  const { book, saveSettings } = useBook();
  const s = book.settings;
  const cur = s.currency;
  const [draft, setDraft] = useState<Partial<Rates>>();
  const v: Rates = { ...s, ...draft };
  useAutosave(draft, saveSettings);
  const set = (patch: Partial<Rates>) => setDraft((d) => ({ ...d, ...patch }));

  return (
    <Screen>
      <BackBar to="Back" title="Gas, wages and bills" onPress={() => router.back()} />
      <T muted>Margo adds a fair share of these to every product. Use your own amounts, or leave a price empty if you don’t pay for it.</T>

      <Card style={{ gap: Spacing.md }}>
        <T kind="h2">Cooking gas</T>
        <NumField label="Price of one tank" currency={cur} value={v.lpgPrice} onChange={(lpgPrice) => set({ lpgPrice })} />
        <NumField label="Hours of cooking from one tank" required value={v.lpgHours} onChange={(lpgHours) => set({ lpgHours })} />
        <T kind="small" muted>Cook with electricity? Enter what you pay for power, and the hours of cooking it covers.</T>
      </Card>

      <Card style={{ gap: Spacing.md }}>
        <T kind="h2">Wages</T>
        <NumField label="Pay for one day" hint="Count your own time too." currency={cur} value={v.wageDay} onChange={(wageDay) => set({ wageDay })} />
        <NumField label="Hours in that day" required max={24} value={v.wageHours} onChange={(wageHours) => set({ wageHours })} />
      </Card>

      <Card>
        <T kind="h2">Bills and fees</T>
        {s.costs.map((c) => (
          <Switchable key={c.id} label={c.name} value={c.on !== false} onValueChange={(on) => saveSettings({ costs: s.costs.map((x) => (x.id === c.id ? { ...x, on } : x)) })}>
            <LinkRow
              title={c.name}
              note={`${c.type === 'pct' ? `${c.amount}%` : price(c.amount, cur)} ${PER[c.type]}`}
              onPress={() => router.push({ pathname: '/cost/[id]', params: { id: c.id } })}
            />
          </Switchable>
        ))}
        <Button kind="secondary" title="+ Add a cost" onPress={() => router.push({ pathname: '/cost/[id]', params: { id: 'new' } })} />
      </Card>

      <Card style={{ gap: Spacing.md }}>
        <T kind="h2">How much you sell</T>
        <SalesQuestion value={v} known={knowsSales(s)} onChange={set} />
        <NumField label="Days you sell in a month" required max={31} value={v.openDays} onChange={(openDays) => set({ openDays, ...(knowsSales({ ...s, ...draft }) ? { monthlyUnits: perDay(v) * openDays } : {}) })} />
      </Card>

      {!s.ratesChecked ? (
        <Button title="These are right" onPress={() => { saveSettings({ ratesChecked: true, salesKnown: knowsSales({ ...s, ...draft }) }); router.back(); }} />
      ) : null}
    </Screen>
  );
}
