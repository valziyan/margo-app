import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Button, Card, Chip, Row, Screen, Stat, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { calcRecipe, monthlyTarget } from '@/core/costing';
import { useAccount } from '@/data/account';
import { useBook } from '@/data/book';
import { money, pct } from '@/lib/format';

export default function Home() {
  const { book, saveRecipe, pending } = useBook();
  const { businesses } = useAccount();
  const cur = book.settings.currency;
  const rows = book.recipes.map((r) => ({ r, c: calcRecipe(book, r) }));
  const flagged = rows.filter((x) => x.c.status === 'loss' || x.c.status === 'low');
  const target = monthlyTarget(book);

  return (
    <Screen>
      <View style={{ gap: Spacing.xs }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Switch business"
          accessibilityHint={businesses.length > 1 ? `You have ${businesses.length} businesses` : 'Add another business'}
          onPress={() => router.push('/businesses')}>
          <T kind="title">{book.settings.shop || 'Your shop'} ▾</T>
        </Pressable>
        <T kind="small" muted>{pending ? 'Saved on this phone. Syncing when online.' : 'All changes saved to your account.'}</T>
      </View>

      {!rows.length ? (
        <Card>
          <T kind="h2">Make your first recipe</T>
          <T muted>Add ingredients, packaging and costs, and Margo suggests the right price.</T>
          <Button title="Go to Recipes" onPress={() => router.navigate('/recipes')} />
        </Card>
      ) : null}

      {flagged.length ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <T kind="h2">Needs attention</T>
            <Chip status="loss" />
          </Row>
          {flagged.map(({ r, c }) => (
            <View key={r.id} style={{ gap: Spacing.sm, paddingVertical: Spacing.sm }}>
              <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: r.id } })}>
                <T kind="label">{r.name || 'Untitled'}</T>
                <T kind="small" muted>
                  Margin {pct(c.margin)} at {money(c.price, cur, 0)}. Suggested {money(c.suggested, cur, 0)}.
                </T>
              </Pressable>
              <Button small title={`Set to ${money(c.suggested, cur, 0)}`} onPress={() => saveRecipe({ ...r, price: c.suggested })} />
            </View>
          ))}
        </Card>
      ) : null}

      {target.month ? (
        <Card>
          <T kind="h2">Monthly bills</T>
          <Stat label="Rent, bills and other monthly costs" value={money(target.month, cur, 0)} />
          {target.piecesPerDay != null ? (
            <>
              <T kind="label" style={{ marginTop: Spacing.sm }}>Each selling day</T>
              <T kind="big">{target.piecesPerDay} pieces</T>
              <T kind="small" muted>
                covers {money(target.billsPerDay, cur, 0)} in bills, based on {target.openDays} selling days. Anything after that is profit.
              </T>
            </>
          ) : (
            <T kind="small" muted>Price a product at a profit to see your daily target.</T>
          )}
        </Card>
      ) : null}
    </Screen>
  );
}
