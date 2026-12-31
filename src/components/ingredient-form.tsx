import { useState } from 'react';
import { View } from 'react-native';

import { Button, Choices, Field, Row, T, Toggle, tooMuch } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { num } from '@/core/costing';
import { amountOf } from '@/core/currency';
import { LIMITS } from '@/core/limits';
import type { Ingredient } from '@/core/types';
import { UNIT_ORDER, UNITS } from '@/core/units';
import { newId, useBook } from '@/data/book';
import { useAutosave } from '@/hooks/use-autosave';
import { symbolOf } from '@/lib/format';

export const blankIngredient = (name = '', kind: Ingredient['kind'] = 'ing'): Ingredient => ({
  id: newId(), name, kind, price: 0, qty: 1, unit: kind === 'pack' ? 'pc' : 'kg', yield: 100, history: [],
});

/** Name, price and pack size of something the person buys. Saves to the book, then calls onSaved. */
export function IngredientForm({ start, isNew, onSaved, onDelete, fixedKind, saveLabel = 'Save' }: { /** The kind is already known, so don't ask. */ fixedKind?: boolean; start: Ingredient; /** Gets a function that stops unsaved edits from being saved on close. */ onDelete?: (stopSaving: () => void) => void; isNew?: boolean; onSaved: (i: Ingredient) => void; saveLabel?: string }) {
  const { book, saveIngredient } = useBook();
  const [d, setD] = useState(start);
  const [price, setPrice] = useState(isNew && !start.price ? '' : String(start.price));
  const [amount, setAmount] = useState(String(start.qty));
  const [yld, setYld] = useState(String(start.yield));
  const [perCup, setPerCup] = useState(start.gPerCup ? String(start.gPerCup) : '');
  const [tried, setTried] = useState(false);
  // Most people only need a price and a pack size, so the rest waits until asked for.
  const [more, setMore] = useState(!isNew);

  // A price nobody touched stays as saved: 1.234 rupiah left by a currency change is not 1,234.
  const paid = (v: string) => (v === String(start.price) ? start.price : amountOf(v, book.settings.currency));
  const pack = d.kind === 'pack';
  const dim = UNITS[d.unit].d;
  const units = UNIT_ORDER.filter((u) => !pack || UNITS[u].d === 'c');
  const big = (n: number) => (n > LIMITS.amount ? tooMuch(LIMITS.amount) : null);
  const errors = {
    name: d.name.trim() ? null : 'Give it a name.',
    price: price.trim() && paid(price) >= 0 ? big(paid(price)) : 'Enter the price you pay.',
    amount: num(amount) > 0 ? big(num(amount)) : 'Enter how much you get.',
    yld: pack || (num(yld) >= 1 && num(yld) <= 100) ? null : 'Enter a number from 1 to 100.',
  };

  const valid = !Object.values(errors).some(Boolean);
  const build = (): Ingredient => {
    const p = paid(price);
    const history = [...(d.history ?? [])];
    if (isNew || start.price !== p) history.push({ price: p, date: Date.now() });
    return {
      ...d, name: d.name.trim(), price: p, qty: num(amount), yield: pack ? 100 : num(yld),
      gPerCup: !pack && dim !== 'c' && num(perCup) > 0 ? num(perCup) : null, history: history.slice(-50),
    };
  };
  const changed =
    d !== start || paid(price) !== start.price || num(amount) !== start.qty || num(yld) !== start.yield || num(perCup) !== num(start.gPerCup);
  // Closing the page without pressing Save keeps edits to an existing item. It saves once, so the
  // price history gets one entry and not one for every key typed.
  const stopSaving = useAutosave(!isNew && valid && changed ? { save: () => saveIngredient(build()) } : undefined, (x) => x.save(), true);

  const save = () => {
    setTried(true);
    if (!valid) return;
    const saved = build();
    stopSaving();
    saveIngredient(saved);
    onSaved(saved);
  };
  const show = (k: keyof typeof errors) => (tried ? errors[k] : null);

  return (
    <View style={{ gap: Spacing.lg }}>
      <Field label="Name" value={d.name} maxLength={100} onChangeText={(name) => setD({ ...d, name })} placeholder={pack ? 'e.g. Paper box' : 'e.g. Ground pork'} error={show('name')} />
      {fixedKind ? null : <Toggle
        label="This is packaging"
        value={pack}
        onValueChange={(v) => setD({ ...d, kind: v ? 'pack' : 'ing', unit: v && UNITS[d.unit].d !== 'c' ? 'pc' : d.unit })}
      />}
      <Row style={{ gap: Spacing.md, alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}><Field label="Price you pay" prefix={symbolOf(book.settings.currency)} keyboardType="decimal-pad" value={price} onChangeText={setPrice} error={show('price')} /></View>
        <View style={{ flex: 1 }}><Field label="For how much" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} suffix={UNITS[d.unit].label} error={show('amount')} /></View>
      </Row>
      <Choices label="Unit" options={units.map((u) => ({ key: u, label: UNITS[u].label }))} value={d.unit} onChange={(unit) => setD({ ...d, unit })} />
      {!pack && !more ? <Button small kind="plain" title="Peel, trim or measure in cups? ›" onPress={() => setMore(true)} /> : null}
      {!pack && more ? (
        <Field label="Usable part" hint="After peeling, trimming or bones. 100% if nothing is thrown away." suffix="%" keyboardType="decimal-pad" value={yld} onChangeText={setYld} error={show('yld')} />
      ) : null}
      {!pack && more && dim !== 'c' ? (
        <Field label="Grams in one cup (optional)" hint="Only needed if you buy it by weight but measure it in cups or spoons, or the other way around." suffix="g" keyboardType="decimal-pad" value={perCup} onChangeText={setPerCup} />
      ) : null}
      {tried && !valid ? <T kind="small" muted>Fill in the fields marked above to save.</T> : null}
      <Button title={saveLabel} onPress={save} />
      {onDelete ? <Button kind="danger" title="Delete" onPress={() => onDelete(stopSaving)} /> : null}
    </View>
  );
}
