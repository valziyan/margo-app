import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Card, Field, LinkRow, Row, Screen, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { costPerBase } from '@/core/costing';
import type { Ingredient } from '@/core/types';
import { BASE_LABEL, UNITS } from '@/core/units';
import { useBook } from '@/data/book';
import { money, qty, unitMoney } from '@/lib/format';

export default function Ingredients() {
  const { book } = useBook();
  const [q, setQ] = useState('');
  const cur = book.settings.currency;
  const add = () => router.push({ pathname: '/ingredient/[id]', params: { id: 'new' } });
  const found = book.ingredients
    .filter((i) => i.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  const note = (i: Ingredient) => {
    const cpb = costPerBase(i);
    return [
      `per ${qty(i.qty)} ${UNITS[i.unit].label}`,
      cpb != null ? `${unitMoney(cpb, cur)} per ${BASE_LABEL[UNITS[i.unit].d]}` : '',
      i.kind === 'ing' && i.yield < 100 ? `${i.yield}% usable` : '',
    ].filter(Boolean).join(' · ');
  };

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <T kind="title">Ingredients</T>
        {book.ingredients.length ? <Button small title="+ New" accessibilityLabel="New ingredient" onPress={add} /> : null}
      </Row>
      {!book.ingredients.length ? (
        <Card style={{ gap: Spacing.md }}>
          <T kind="h2">Nothing here yet</T>
          <T muted>Add what you buy, food and packaging, with the price you pay. When a price changes, update it here and every recipe follows.</T>
          <Button title="Add your first ingredient" onPress={add} />
        </Card>
      ) : null}
      {book.ingredients.length > 6 ? <Field label="Search" value={q} onChangeText={setQ} placeholder="e.g. milk" autoCorrect={false} /> : null}
      {q.trim() && !found.length ? <T muted>Nothing matches “{q.trim()}”.</T> : null}
      {([['ing', 'Food'], ['pack', 'Packaging']] as const).map(([kind, title]) => {
        const items = found.filter((i) => i.kind === kind);
        if (!items.length) return null;
        return (
          <View key={kind} style={{ gap: Spacing.sm }}>
            <T kind="h2" accessibilityRole="header">{title}</T>
            <Card style={{ gap: 0, paddingVertical: Spacing.xs }}>
              {items.map((i, at) => (
                <LinkRow key={i.id} first={!at} title={i.name} note={note(i)} value={money(i.price, cur)} onPress={() => router.push({ pathname: '/ingredient/[id]', params: { id: i.id } })} />
              ))}
            </Card>
          </View>
        );
      })}
    </Screen>
  );
}
