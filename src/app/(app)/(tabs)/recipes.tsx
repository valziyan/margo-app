import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Button, Card, Chip, Field, Row, Screen, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { calcRecipe, comboCalc } from '@/core/costing';
import { newId, useBook } from '@/data/book';
import { money, pct, price } from '@/lib/format';
import { search } from '@/lib/search';

export default function Recipes() {
  const { book } = useBook();
  const [q, setQ] = useState('');
  const recipes = search(book.recipes, q);
  const combos = search(book.combos, q);
  const cur = book.settings.currency;
  // Nothing is saved until the person types a name or adds an ingredient.
  const add = () => router.push({ pathname: '/recipe/[id]', params: { id: newId(), isNew: '1' } });
  const addCombo = () => router.push({ pathname: '/combo/[id]', params: { id: newId(), isNew: '1' } });

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <T kind="title">Recipes</T>
        {book.recipes.length ? <Button small title="+ New" accessibilityLabel="New recipe" onPress={add} /> : null}
      </Row>
      {!book.recipes.length ? (
        <Card style={{ gap: Spacing.md }}>
          <T kind="h2">No recipes yet</T>
          <T muted>Add one product you sell. List what goes in it, and Margo shows what it costs and what to charge.</T>
          <Button title="Make your first recipe" onPress={add} />
        </Card>
      ) : null}
      {q || book.recipes.length + book.combos.length > 6 ? <Field label="Search recipes" value={q} onChangeText={setQ} placeholder="e.g. siomai" autoCorrect={false} /> : null}
      {q.trim() && !recipes.length && !combos.length ? <T muted>Nothing matches “{q.trim()}”.</T> : null}
      {recipes.map((r) => {
        const c = calcRecipe(book, r);
        const known = !c.empty && !c.errors;
        return (
          <Pressable key={r.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: r.id } })}>
            <Card>
              <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <T kind="h2" style={{ flex: 1 }}>{r.name || 'Untitled recipe'}</T>
                <Chip status={c.status} simple={!c.useBiz || c.billsOut} />
              </Row>
              <Row style={{ flexWrap: 'wrap', alignItems: 'flex-start', columnGap: Spacing.xl, rowGap: Spacing.sm }}>
                <Fig label={`Cost per ${r.unitName || 'piece'}`} value={known ? money(c.perPc, cur) : '–'} />
                <Fig label="Price" value={c.price ? price(c.price, cur) : '–'} />
                <Fig label={c.useBiz && !c.billsOut ? 'Margin' : 'You keep'} value={c.price && known ? pct(c.margin) : '–'} />
              </Row>
              {!c.useBiz ? <T kind="small" muted>Ingredients and packaging only</T> : c.billsOut ? <T kind="small" muted>Monthly bills not included</T> : null}
            </Card>
          </Pressable>
        );
      })}

      {book.recipes.length ? (
        <Row style={{ justifyContent: 'space-between' }}>
          <T kind="h2">Combos</T>
          <Button small kind="secondary" title="+ New combo" onPress={addCombo} />
        </Row>
      ) : null}
      {book.recipes.length && !book.combos.length ? <T muted>Sell products together for one price, and see if it still earns.</T> : null}
      {combos.map((cb) => {
        const k = comboCalc(book, cb);
        const known = k.status !== 'incomplete';
        return (
          <Pressable key={cb.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/combo/[id]', params: { id: cb.id } })}>
            <Card>
              <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <T kind="h2" style={{ flex: 1 }}>{cb.name || 'Untitled combo'}</T>
                <Chip status={k.status} simple={k.simple || k.billsOut} />
              </Row>
              <Row style={{ flexWrap: 'wrap', alignItems: 'flex-start', columnGap: Spacing.xl, rowGap: Spacing.sm }}>
                <Fig label="Cost" value={known ? money(k.cost, cur) : '–'} />
                <Fig label="Price" value={k.price ? price(k.price, cur) : '–'} />
                <Fig label="One by one" value={known ? price(k.sepItems, cur) : '–'} />
              </Row>
            </Card>
          </Pressable>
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
