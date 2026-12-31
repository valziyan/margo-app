import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { useUndo } from '@/components/undo';
import { Button, Card, Chip, Row, Screen, Stat, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { calcRecipe, isFull, knowsSales, monthlyTarget, perDay } from '@/core/costing';
import { useAccount } from '@/data/account';
import { useIsGuest } from '@/data/auth';
import { newId, useBook } from '@/data/book';
import { money, pct, price, qty } from '@/lib/format';
import { search } from '@/lib/search';

/** How many products to list before "Show all". A price rise can flag every recipe at once. */
const FEW = 5;

export default function Home() {
  const { book, saveRecipe, saveSettings, pending } = useBook();
  const undo = useUndo();
  const guest = useIsGuest();
  const { businesses } = useAccount();
  const cur = book.settings.currency;
  const rows = search(book.recipes, '').map((r) => ({ r, c: calcRecipe(book, r) }));
  // Losing money comes first, so a short list never hides it.
  const flagged = (['loss', 'incomplete', 'low'] as const).flatMap((status) => rows.filter((x) => x.c.status === status));
  const [all, setAll] = useState(false);
  const noRates = !book.settings.lpgPrice && !book.settings.wageDay;
  const target = monthlyTarget(book);
  // Bills matter only once the seller counts them in a recipe of their own.
  const countsBills = book.recipes.some((r) => !r.ex && isFull(r));

  const costOne = <Button title="Cost a product" onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: newId(), isNew: '1' } })} />;

  return (
    <Screen>
      <View style={{ gap: Spacing.xs }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Switch business"
          accessibilityHint={businesses.length > 1 ? `You have ${businesses.length} businesses` : 'Add another business'}
          style={{ minHeight: 44, justifyContent: 'center' }}
          onPress={() => router.push('/businesses')}>
          <T kind="title">{book.settings.shop || 'Your shop'} ▾</T>
        </Pressable>
        <T kind="small" muted>{pending ? 'Saved on this phone. Syncing when online.' : guest ? 'You’re using Margo without an account.' : 'All changes saved to your account.'}</T>
      </View>

      {!rows.length ? (
        <Card style={{ gap: Spacing.md }}>
          <T kind="h2">Make your first recipe</T>
          <T muted>Add your ingredients, and Margo shows what one costs and what to charge.</T>
          {costOne}
        </Card>
      ) : costOne}

      {guest && book.recipes.some((r) => !r.ex) ? (
        <Card style={{ gap: Spacing.md }}>
          <T kind="h2">Keep your recipes</T>
          <T muted>They’re tied to this phone. Sign in and they’re safe if you lose it or change phones.</T>
          <Button kind="secondary" title="Sign in to keep them" onPress={() => router.push('/settings')} />
        </Card>
      ) : null}

      {countsBills && !book.settings.ratesChecked ? (
        <Card style={{ gap: Spacing.md }}>
          <T kind="h2">{noRates ? 'Add your gas, wages and bills' : 'Check your gas, wages and bills'}</T>
          <T muted>
            {noRates
              ? 'They are at zero now, so your costs look lower than they really are.'
              : 'Margo started with typical amounts. Change them to yours so every price is right.'}
          </T>
          <Button title={noRates ? 'Add them' : 'Check them'} kind="secondary" onPress={() => router.push('/costs')} />
          <Button kind="plain" title={noRates ? 'I don’t have these costs' : 'They look right'} onPress={() => saveSettings({ ratesChecked: true, salesKnown: knowsSales(book.settings) })} />
        </Card>
      ) : null}

      {flagged.length ? (
        <Card>
          <T kind="h2">Needs attention</T>
          {(all ? flagged : flagged.slice(0, FEW)).map(({ r, c }) => (
            <View key={r.id} style={{ gap: Spacing.sm, paddingVertical: Spacing.sm }}>
              <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: r.id } })} style={{ minHeight: 44 }}>
                <Row style={{ alignItems: 'flex-start' }}>
                  <T kind="label" style={{ flex: 1 }}>{r.name || 'Untitled recipe'}</T>
                  <Chip status={c.status} simple={!c.useBiz || c.billsOut} />
                </Row>
                <T kind="small" muted>
                  {c.status === 'incomplete'
                    ? 'Something in this recipe is missing or can’t be counted. Tap to fix it.'
                    : `${c.useBiz && !c.billsOut ? 'Margin' : 'You keep'} ${pct(c.margin)} at ${price(c.price, cur)}. Suggested ${price(c.suggested, cur)}.`}
                </T>
              </Pressable>
              {c.status !== 'incomplete' ? (
                <Button
                  small
                  kind="secondary"
                  title={`Change price to ${price(c.suggested, cur)}`}
                  onPress={() => {
                    saveRecipe({ ...r, price: c.suggested });
                    undo.show(`${r.name || 'Price'} is now ${price(c.suggested, cur)}`, () => saveRecipe(r));
                  }}
                />
              ) : null}
            </View>
          ))}
          {!all && flagged.length > FEW ? <Button small kind="plain" title={`Show all ${flagged.length}`} onPress={() => setAll(true)} /> : null}
        </Card>
      ) : null}

      {target.month && (countsBills || book.settings.ratesChecked) ? (
        <Card>
          <T kind="h2">Monthly bills</T>
          <Stat label="Rent, bills and other monthly costs" value={price(target.month, cur)} />
          {target.piecesPerDay != null ? (
            <>
              <T kind="label" style={{ marginTop: Spacing.sm }}>Each selling day</T>
              <T kind="big">{target.piecesPerDay} {target.piecesPerDay === 1 ? 'piece' : 'pieces'}</T>
              <T kind="small" muted>
                covers {money(target.billsPerDay, cur)} in bills, based on {target.openDays} selling days. Anything after that is profit.
              </T>
              <T kind="small" muted>
                {knowsSales(book.settings) ? `You said you sell about ${qty(perDay(book.settings))} a day. ` : ''}This is a rough guide. It assumes your products sell about equally.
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
