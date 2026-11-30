import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { Button, Card, Row, Screen, T } from '@/components/ui';
import { costPerBase } from '@/core/costing';
import { BASE_LABEL, UNITS } from '@/core/units';
import { useBook } from '@/data/book';
import { money, qty } from '@/lib/format';

export default function Ingredients() {
  const { book } = useBook();
  const cur = book.settings.currency;
  const sorted = [...book.ingredients].sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <T kind="title">Ingredients</T>
        <Button small title="+ New" onPress={() => router.push({ pathname: '/ingredient/[id]', params: { id: 'new' } })} />
      </Row>
      {!sorted.length ? <T muted>Add what you buy: ingredients and packaging, with the price you pay.</T> : null}
      {sorted.map((i) => {
        const cpb = costPerBase(i);
        return (
          <Pressable key={i.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/ingredient/[id]', params: { id: i.id } })}>
            <Card>
              <Row style={{ justifyContent: 'space-between' }}>
                <T kind="label" style={{ flex: 1 }}>{i.name}</T>
                <T kind="label">{money(i.price, cur)}</T>
              </Row>
              <T kind="small" muted>
                {i.kind === 'pack' ? 'Packaging · ' : ''}per {qty(i.qty)} {UNITS[i.unit].label}
                {cpb != null ? ` · ${money(cpb, cur, cpb < 1 ? 3 : 2)} per ${BASE_LABEL[UNITS[i.unit].d]}` : ''}
                {i.kind === 'ing' && i.yield < 100 ? ` · ${i.yield}% usable` : ''}
              </T>
            </Card>
          </Pressable>
        );
      })}
    </Screen>
  );
}
