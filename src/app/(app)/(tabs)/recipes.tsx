import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Button, Card, Chip, Row, Screen, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { calcRecipe, comboCalc } from '@/core/costing';
import type { Recipe } from '@/core/types';
import { newId, useBook } from '@/data/book';
import { money, pct } from '@/lib/format';

export default function Recipes() {
  const { book, saveRecipe } = useBook();
  const cur = book.settings.currency;

  const add = () => {
    const r: Recipe = {
      id: newId(), name: '', servings: 10, unitName: 'piece', lines: [], packs: [], gasMin: 0, laborMin: 0,
      others: [], mode: 'margin', modeVal: book.settings.targetMargin, price: 0,
    };
    saveRecipe(r);
    router.push({ pathname: '/recipe/[id]', params: { id: r.id } });
  };

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <T kind="title">Recipes</T>
        <Button small title="+ New" onPress={add} />
      </Row>
      {book.recipes.map((r) => {
        const c = calcRecipe(book, r);
        return (
          <Pressable key={r.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: r.id } })}>
            <Card>
              <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <T kind="h2" style={{ flex: 1 }}>{r.name || 'Untitled recipe'}</T>
                <Chip status={c.status} />
              </Row>
              <Row style={{ gap: Spacing.xl }}>
                <Fig label={`Cost per ${r.unitName || 'piece'}`} value={money(c.perPc, cur)} />
                <Fig label="Price" value={c.price ? money(c.price, cur, 0) : '–'} />
                <Fig label="Margin" value={c.price ? pct(c.margin) : '–'} />
              </Row>
            </Card>
          </Pressable>
        );
      })}

      {book.combos.length ? <T kind="h2">Combos</T> : null}
      {book.combos.map((cb) => {
        const k = comboCalc(book, cb);
        return (
          <Card key={cb.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T kind="h2" style={{ flex: 1 }}>{cb.name || 'Untitled combo'}</T>
              <Chip status={k.status} />
            </Row>
            <Row style={{ gap: Spacing.xl }}>
              <Fig label="Cost" value={money(k.cost, cur)} />
              <Fig label="Price" value={k.price ? money(k.price, cur, 0) : '–'} />
              <Fig label="Suggested" value={money(k.suggested, cur, 0)} />
            </Row>
          </Card>
        );
      })}
    </Screen>
  );
}

function Fig({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <T kind="small" muted>{label}</T>
      <T kind="label">{value}</T>
    </View>
  );
}
