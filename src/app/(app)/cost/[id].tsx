import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useUndo } from '@/components/undo';
import { Button, Choices, Field, NumField, Screen, T } from '@/components/ui';
import type { BusinessCost, CostType } from '@/core/types';
import { newId, useBook } from '@/data/book';
import { symbolOf } from '@/lib/format';

const TYPES: { key: CostType; label: string; note: string }[] = [
  { key: 'month', label: 'Every month', note: 'Shared across all the pieces you sell in a month. Good for rent and internet.' },
  { key: 'batch', label: 'Every batch', note: 'Shared across the pieces in one batch. Good for a delivery run or cleaning.' },
  { key: 'piece', label: 'Every piece', note: 'Added to each piece. Good for a sticker or a permit fee.' },
  { key: 'pct', label: '% of the price', note: 'Taken from each sale. Good for card and e-wallet fees.' },
];

export default function CostForm() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { book, saveSettings } = useBook();
  const undo = useUndo();
  const costs = book.settings.costs;
  const existing = costs.find((c) => c.id === id);
  const [d, setD] = useState<BusinessCost>(() => existing ?? { id: newId(), name: '', amount: 0, type: 'month', on: true });
  const [tried, setTried] = useState(false);
  const pct = d.type === 'pct';

  const save = () => {
    setTried(true);
    if (!d.name.trim()) return;
    const next = { ...d, name: d.name.trim(), amount: pct ? Math.min(90, d.amount) : d.amount };
    saveSettings({ costs: existing ? costs.map((c) => (c.id === id ? next : c)) : [...costs, next] });
    router.back();
  };

  return (
    <Screen>
      <T kind="h2">{existing ? 'Edit cost' : 'Add a cost'}</T>
      <Field label="Name" maxLength={60} value={d.name} onChangeText={(name) => setD({ ...d, name })} placeholder="e.g. Rent" error={tried && !d.name.trim() ? 'Give it a name.' : null} />
      <T kind="label">You pay it</T>
      <Choices label="You pay it" options={TYPES} value={d.type} onChange={(type) => setD({ ...d, type })} />
      <T kind="small" muted>{TYPES.find((x) => x.key === d.type)!.note}</T>
      <NumField label="Amount" prefix={pct ? undefined : symbolOf(book.settings.currency)} suffix={pct ? '%' : undefined} max={pct ? 90 : undefined} value={d.amount} onChange={(amount) => setD({ ...d, amount })} />
      <Button title="Save" onPress={save} />
      {existing ? (
        <Button
          kind="danger"
          title="Delete"
          onPress={() => {
            saveSettings({ costs: costs.filter((c) => c.id !== id) });
            undo.show(`${existing.name} deleted`, () => saveSettings({ costs }));
            router.back();
          }}
        />
      ) : null}
    </Screen>
  );
}
