import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Field, Row, Screen, T, Toggle } from '@/components/ui';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { num } from '@/core/costing';
import type { Ingredient } from '@/core/types';
import { UNIT_ORDER, UNITS } from '@/core/units';
import { newId, useBook } from '@/data/book';
import { useTheme } from '@/hooks/use-theme';

const blank = (): Ingredient => ({ id: newId(), name: '', kind: 'ing', price: 0, qty: 1, unit: 'kg', yield: 100, history: [] });

export default function IngredientSheet() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { book, saveIngredient, remove } = useBook();
  const existing = book.ingredients.find((i) => i.id === id);
  const [d, setD] = useState<Ingredient>(existing ?? blank());
  const [price, setPrice] = useState(d.price ? String(d.price) : '');
  const [amount, setAmount] = useState(String(d.qty));
  const [yld, setYld] = useState(String(d.yield));
  const cur = book.settings.currency;

  const save = () => {
    const p = num(price);
    const history = [...(d.history ?? [])];
    if (!existing || existing.price !== p) history.push({ price: p, date: Date.now() });
    saveIngredient({
      ...d,
      name: d.name.trim() || 'Untitled',
      price: p,
      qty: num(amount) || 1,
      yield: Math.min(100, Math.max(1, num(yld) || 100)),
      history: history.slice(-50),
    });
    router.back();
  };

  return (
    <Screen>
      <T kind="h2">{existing ? 'Edit item' : 'New item'}</T>
      <Field label="Name" value={d.name} onChangeText={(v) => setD({ ...d, name: v })} placeholder="e.g. Ground pork" />
      <Toggle label="This is packaging" value={d.kind === 'pack'} onValueChange={(v) => setD({ ...d, kind: v ? 'pack' : 'ing' })} />
      <Row style={{ gap: Spacing.md }}>
        <View style={{ flex: 1 }}><Field label="Price you pay" prefix={cur} keyboardType="decimal-pad" value={price} onChangeText={setPrice} /></View>
        <View style={{ flex: 1 }}><Field label="For how much" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} /></View>
      </Row>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm }}>
        {UNIT_ORDER.map((u) => {
          const on = d.unit === u;
          return (
            <Pressable
              key={u}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => setD({ ...d, unit: u })}
              style={{ borderRadius: Radius.pill, paddingVertical: 6, paddingHorizontal: 12, backgroundColor: on ? t.sky : t.field, borderWidth: 2, borderColor: on ? t.skyDeep : t.line }}>
              <T style={{ fontFamily: Fonts.bodyBold, color: on ? t.navy : t.ink }}>{UNITS[u].label}</T>
            </Pressable>
          );
        })}
      </View>
      {d.kind === 'ing' ? (
        <Field label="Usable part" hint="After peeling, trimming or bones. 100% if nothing is thrown away." suffix="%" keyboardType="decimal-pad" value={yld} onChangeText={setYld} />
      ) : null}
      <Button title="Save" onPress={save} />
      {existing ? (
        <Button kind="secondary" title="Delete" onPress={() => { remove('ingredients', existing.id); router.back(); }} />
      ) : null}
    </Screen>
  );
}
