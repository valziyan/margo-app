import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { AddButton, BackBar, BigMoney, Button, Card, Chip, Field, NumField, Row, Screen, Stat, T } from '@/components/ui';
import { Fonts, Spacing } from '@/constants/theme';
import { comboCalc } from '@/core/costing';
import { LIMITS } from '@/core/limits';
import type { Combo } from '@/core/types';
import { useBook } from '@/data/book';
import { useAutosave } from '@/hooks/use-autosave';
import { useTheme } from '@/hooks/use-theme';
import { money, pct, price } from '@/lib/format';
import { search } from '@/lib/search';

/** A new combo is kept only once it holds something worth keeping. */
const worthSaving = (k: Combo) => !!(k.name.trim() || k.items.length || k.extras.length);

/** Products sold together for one price. */
export default function ComboScreen() {
  const t = useTheme();
  const { id, isNew } = useLocalSearchParams<{ id: string; isNew?: string }>();
  const { book, saveCombo, remove } = useBook();
  const [q, setQ] = useState('');
  const saved = book.combos.find((k) => k.id === id);
  const [edited, setDraft] = useState<Combo | undefined>(() => (isNew && !saved ? { id, name: '', items: [], extras: [], price: 0 } : undefined));
  const draft = edited ?? saved;
  const stopSaving = useAutosave(edited && (saved || worthSaving(edited)) ? edited : undefined, saveCombo);

  if (!draft) {
    return (
      <Screen>
        <BackBar to="Recipes" onPress={() => router.back()} />
        <T>This combo was deleted.</T>
      </Screen>
    );
  }
  const cur = book.settings.currency;
  const k = comboCalc(book, draft);
  const part = k.simple || k.billsOut;
  const set = (patch: Partial<Combo>) => setDraft((d) => ({ ...(d ?? draft), ...patch }));
  const count = (recipeId: string) => draft.items.find((i) => i.recipeId === recipeId)?.qty ?? 0;
  const setCount = (recipeId: string, qty: number) => {
    const has = draft.items.some((i) => i.recipeId === recipeId);
    set({
      items: qty <= 0 ? draft.items.filter((i) => i.recipeId !== recipeId)
        : has ? draft.items.map((i) => (i.recipeId === recipeId ? { ...i, qty } : i))
          : [...draft.items, { recipeId, qty }],
    });
  };
  // Picked products stay in sight, so a search never hides what is already in the combo.
  const found = search(book.recipes, q);
  const listed = search(book.recipes, '').filter((r) => count(r.id) > 0 || found.includes(r));
  const missing = draft.items.filter((i) => !book.recipes.some((r) => r.id === i.recipeId));

  const why = k.suggestion === 'target'
    ? 'This reaches your target margin and is still cheaper than buying each item alone.'
    : k.suggestion === 'discount'
      ? `About 10% less than buying them one by one (${price(k.sepItems, cur)}), so customers have a reason to choose it. Your full target margin would cost more than that.`
      : 'This only covers your cost. A lower price would lose money.';

  const del = () =>
    Alert.alert(`Delete ${draft.name || 'this combo'}?`, 'The products in it stay in your recipes.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { stopSaving(); remove('combos', draft.id); router.back(); } },
    ]);

  return (
    <Screen>
      <BackBar to="Recipes" onPress={() => router.back()}>
        <Chip status={k.status} simple={part} />
      </BackBar>
      <Card>
        <Field label="Combo name" maxLength={100} value={draft.name} onChangeText={(name) => set({ name })} placeholder="e.g. Snack set" />
      </Card>

      <Card style={{ gap: Spacing.md }}>
        <T kind="h2">What’s in it</T>
        {!book.recipes.length ? <T muted>Make a recipe first, then add it here.</T> : null}
        {book.recipes.length > 6 ? <Field label="Search products" value={q} onChangeText={setQ} placeholder="e.g. siomai" autoCorrect={false} /> : null}
        {q.trim() && !found.length ? <T muted>Nothing matches “{q.trim()}”.</T> : null}
        {listed.map((r) => {
          const n = count(r.id);
          const name = r.name || 'Untitled recipe';
          return (
            <Row key={r.id}>
              <T style={{ flex: 1, fontFamily: n ? Fonts.bodyBold : Fonts.body }}>{name}</T>
              <Step glyph="−" label={`One less ${name}`} disabled={!n} onPress={() => setCount(r.id, n - 1)} />
              <T style={{ minWidth: 28, textAlign: 'center', fontFamily: Fonts.bodyBlack }}>{n}</T>
              <Step glyph="+" label={`One more ${name}`} disabled={!n && draft.items.length >= LIMITS.items} onPress={() => setCount(r.id, n + 1)} />
            </Row>
          );
        })}
        {draft.items.length >= LIMITS.items ? <T kind="small" muted>A combo can hold up to {LIMITS.items} products.</T> : null}
        {missing.length ? (
          <View style={{ gap: Spacing.sm }}>
            <T style={{ color: t.bad }}>{missing.length === 1 ? 'A product' : `${missing.length} products`} in this combo was deleted, so the cost is too low.</T>
            <Button small kind="secondary" title="Remove from combo" onPress={() => set({ items: draft.items.filter((i) => !missing.includes(i)) })} />
          </View>
        ) : null}
      </Card>

      <Card style={{ gap: Spacing.md }}>
        <T kind="h2">Extras</T>
        <T kind="small" muted>Things you buy ready to sell, like bottled drinks.</T>
        {draft.extras.map((e, at) => {
          const patch = (p: Partial<typeof e>) => set({ extras: draft.extras.map((x, i) => (i === at ? { ...x, ...p } : x)) });
          return (
            <View key={at}>
              <Row style={{ gap: Spacing.md, alignItems: 'flex-start' }}>
                <View style={{ flex: 3 }}><Field label="Extra" maxLength={60} value={e.name} onChangeText={(name) => patch({ name })} placeholder="e.g. Bottled water" /></View>
                <View style={{ flex: 2 }}><NumField label="Your cost" currency={cur} value={e.cost} onChange={(cost) => patch({ cost })} /></View>
              </Row>
              <Button small kind="plain" title="Remove" accessibilityLabel={`Remove ${e.name || 'extra'}`} style={{ alignSelf: 'flex-end' }} onPress={() => set({ extras: draft.extras.filter((_, i) => i !== at) })} />
            </View>
          );
        })}
        <AddButton count={draft.extras.length} max={LIMITS.extras} title="+ Add an extra" onPress={() => set({ extras: [...draft.extras, { name: '', cost: 0 }] })} />
      </Card>

      <Card style={{ gap: Spacing.md }}>
        <T kind="h2">Price</T>
        {!draft.items.length ? <T muted>Add products to see the cost and a suggested price.</T> : k.status === 'incomplete' ? (
          <T muted>One of the products has an incomplete cost. Open its recipe to fix it.</T>
        ) : (
          <>
            <View>
              <Stat label="Your cost" value={money(k.cost, cur)} />
              <Stat label="Bought one by one" value={price(k.sepItems, cur)} />
              {k.extras.some((e) => e.cost > 0) ? <T kind="small" muted>Extras count at what they cost you.</T> : null}
            </View>
            <View>
              <T kind="label" muted>Suggested price</T>
              <BigMoney value={k.suggested} currency={cur} whole />
              <T kind="small" muted>{why}</T>
            </View>
            {k.price !== k.suggested ? <Button title={`Use ${price(k.suggested, cur)}`} onPress={() => set({ price: k.suggested })} /> : null}
          </>
        )}
        <NumField label="Your price" currency={cur} value={draft.price} onChange={(p) => set({ price: p })} />
        {k.price > 0 && draft.items.length && k.status !== 'incomplete' ? (
          <View>
            <Stat label={part ? 'Left from each combo' : 'Profit'} value={money(k.profit, cur)} tone={k.profit < 0 ? 'bad' : 'ok'} />
            <Stat label={part ? 'You keep' : 'Margin'} value={pct(k.margin)} />
            {k.sepItems > 0 ? <Stat label={k.save >= 0 ? 'Customer saves' : 'Costs the customer more by'} value={price(Math.abs(k.save), cur)} tone={k.save < 0 ? 'bad' : undefined} /> : null}
            {k.simple ? <T kind="small" muted>Some products here count only ingredients and packaging. What is left also has to pay for gas, your time and bills.</T> : k.billsOut ? <T kind="small" muted>Monthly bills are not included. What is left also has to pay for them.</T> : null}
          </View>
        ) : null}
      </Card>
      {saved ? <Button kind="danger" title="Delete combo" onPress={del} /> : null}
    </Screen>
  );
}

function Step({ glyph, label, disabled, onPress }: { glyph: string; label: string; disabled?: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={{ width: 44, height: 44, borderRadius: 14, borderWidth: 2, borderColor: t.edge, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : 1 }}>
      <T style={{ fontFamily: Fonts.bodyBlack }}>{glyph}</T>
    </Pressable>
  );
}
