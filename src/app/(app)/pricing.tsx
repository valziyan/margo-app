import { router } from 'expo-router';
import { useState } from 'react';

import { useUndo } from '@/components/undo';
import { BackBar, Button, Card, Field, LinkRow, NumField, Screen, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { isFull } from '@/core/costing';
import { currencyOf } from '@/core/currency';
import type { Settings } from '@/core/types';
import { useBook } from '@/data/book';
import { useAutosave } from '@/hooks/use-autosave';
import { marginWords, symbolOf } from '@/lib/format';

/** The open business: its name, currency, and how prices are set. */
export default function Pricing() {
  const { book, saveSettings, saveRecipe } = useBook();
  const undo = useUndo();
  const s = book.settings;
  const [draft, setDraft] = useState<Partial<Pick<Settings, 'shop' | 'targetMargin' | 'roundTo'>>>();
  const v = { ...s, ...draft };
  useAutosave(draft, saveSettings);
  const set = (patch: NonNullable<typeof draft>) => setDraft((d) => ({ ...d, ...patch }));
  const c = currencyOf(s.currency);
  const behind = book.recipes.filter((r) => isFull(r) && r.mode === 'margin' && r.modeVal !== v.targetMargin);
  const count = behind.length === 1 ? '1 recipe' : `${behind.length} recipes`;

  return (
    <Screen>
      <BackBar to="Back" title="Business and prices" onPress={() => router.back()} />
      <Card style={{ gap: Spacing.md }}>
        <Field label="Business name" maxLength={60} value={v.shop} onChangeText={(shop) => set({ shop })} placeholder="e.g. Lina’s Kitchen" />
        <LinkRow title="Currency" note={c.name} value={`${c.symbol} ${c.code === c.symbol ? '' : c.code}`.trim()} onPress={() => router.push('/currency')} />
      </Card>
      <Card style={{ gap: Spacing.md }}>
        <NumField
          label="Target profit margin"
          hint={`${marginWords(v.targetMargin, s.currency)} Used when gas, labor and bills are counted.`}
          suffix="%"
          required
          max={90}
          maxNote="90% is the most Margo can use. Costs need the rest."
          value={v.targetMargin}
          onChange={(targetMargin) => set({ targetMargin })}
        />
        {behind.length ? (
          <>
            <T kind="small" muted>New recipes will aim for {v.targetMargin}%. You have {count} with a different margin.</T>
            <Button
              small
              kind="secondary"
              title={`Use ${v.targetMargin}% for ${behind.length === 1 ? 'it' : 'them'} too`}
              onPress={() => {
                behind.forEach((r) => saveRecipe({ ...r, modeVal: v.targetMargin }));
                undo.show(`${count} updated`, () => behind.forEach(saveRecipe));
              }}
            />
          </>
        ) : null}
        <NumField label="Round prices up to the nearest" hint="Suggested prices end on this step." prefix={symbolOf(s.currency)} required value={v.roundTo} onChange={(roundTo) => set({ roundTo })} />
      </Card>
    </Screen>
  );
}
