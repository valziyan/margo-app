import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { LineSheet } from '@/components/line-sheet';
import { StepsEditor } from '@/components/steps-editor';
import { useUndo } from '@/components/undo';
import { AddButton, BackBar, BigMoney, Button, Card, Chip, Field, LinkRow, NumField, Row, Screen, Stat, T, Toggle } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { SalesQuestion, type Sales } from '@/components/sales-question';
import { biz, calcRecipe, knowsSales, SIMPLE_MARGIN, startsFull, unitsFit, withFullCost } from '@/core/costing';
import { LIMITS } from '@/core/limits';
import type { Recipe } from '@/core/types';
import { UNITS } from '@/core/units';
import { useBook } from '@/data/book';
import { useAutosave } from '@/hooks/use-autosave';
import { useTheme } from '@/hooks/use-theme';
import { beforeBillsWords, leftWords, marginWords, money, pct, price, qty } from '@/lib/format';

const blank = (id: string, full: boolean, targetMargin: number): Recipe => ({
  id, name: '', servings: 10, unitName: 'piece', lines: [], packs: [], gasMin: 0, laborMin: 0, others: [], mode: 'margin', modeVal: full ? targetMargin : SIMPLE_MARGIN, price: 0, useBiz: full,
});

/** A new recipe is kept only once it holds something worth keeping. */
const worthSaving = (r: Recipe) => !!(r.name.trim() || r.lines.length || r.packs.length || r.others.length || r.steps?.length);

export default function RecipeScreen() {
  const t = useTheme();
  const undo = useUndo();
  const { id, isNew } = useLocalSearchParams<{ id: string; isNew?: string }>();
  const { book, saveRecipe, saveSettings, remove } = useBook();
  // Asked once. It stays on this page after the first digit is saved, so the number can be finished.
  const [ask] = useState(() => book.settings.salesKnown == null && !knowsSales(book.settings));
  const [sales, setSales] = useState<Partial<Sales>>();
  useAutosave(sales, saveSettings);
  const saved = book.recipes.find((r) => r.id === id);
  const [edited, setDraft] = useState<Recipe | undefined>(() => (isNew && !saved ? blank(id, startsFull(book), book.settings.targetMargin) : undefined));
  const [editing, setEditing] = useState<{ list: 'lines' | 'packs'; at: number | null } | null>(null);
  const draft = edited ?? saved;
  const stopSaving = useAutosave(edited && (saved || worthSaving(edited)) ? edited : undefined, saveRecipe);

  // An undo for this draft makes no sense once the page is closed.
  const { clear } = undo;
  useEffect(() => clear, [clear]);

  if (!draft) {
    return (
      <Screen>
        <BackBar to="Recipes" onPress={() => router.back()} />
        <T>This recipe was deleted.</T>
      </Screen>
    );
  }
  const cur = book.settings.currency;
  const c = calcRecipe(book, draft);
  const unit = draft.unitName.trim() || 'piece';
  const full = c.useBiz;
  // A new page stays short, but costs that were typed must always be reachable, even with no ingredients.
  const hasExtras = !c.empty || full || !!draft.others.length || draft.gasMin > 0 || draft.laborMin > 0;
  const words = c.billsOut ? beforeBillsWords : full ? marginWords : leftWords;
  const whole = full && !c.billsOut;
  const costLabel = c.billsOut ? `Cost per ${unit}, before bills` : `Full cost per ${unit}`;
  const bills = biz(book.settings).month;
  const noRates = !book.settings.lpgPrice && !book.settings.wageDay;
  const set = (patch: Partial<Recipe>) => setDraft((d) => ({ ...(d ?? draft), ...patch }));

  const setFull = (on: boolean) => setDraft((d) => withFullCost(d ?? draft, on, book.settings));

  const del = () => {
    const combos = book.combos.filter((k) => k.items.some((i) => i.recipeId === draft.id)).map((k) => k.name || 'Untitled combo');
    Alert.alert(
      `Delete ${draft.name || 'this recipe'}?`,
      combos.length ? `It is part of ${combos.join(', ')}. This can’t be undone.` : 'This can’t be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => { stopSaving(); remove('recipes', draft.id); router.back(); } },
      ],
    );
  };

  /** Removes one row from a list in the draft. Undo puts it back and keeps any edits made since. */
  const removeAt = (list: 'lines' | 'packs' | 'others' | 'steps', at: number, name: string) => {
    const rows: unknown[] = draft[list] ?? [];
    set({ [list]: rows.filter((_, k) => k !== at) });
    undo.show(`${name} removed`, () =>
      setDraft((d) => {
        const now: unknown[] = [...((d ?? draft)[list] ?? [])];
        // The person filled the list again after removing this one.
        if (list !== 'others' && now.length >= LIMITS[list]) return d;
        now.splice(at, 0, rows[at]);
        return { ...(d ?? draft), [list]: now };
      }),
    );
  };

  const at = editing?.at ?? null;
  const packLine = editing?.list === 'packs' && at != null ? draft.packs[at] : undefined;
  const line = editing?.list === 'lines' && at != null ? draft.lines[at] : packLine ? { ...packLine, unit: 'pc' as const } : undefined;

  return (
    <Screen>
      <BackBar to="Recipes" onPress={() => router.back()}>
        <Chip status={c.status} simple={!whole} />
      </BackBar>

      <Card style={{ gap: Spacing.md }}>
        <Field label="Product name" maxLength={100} value={draft.name} onChangeText={(name) => set({ name })} placeholder="e.g. Pork siomai" />
        <Row style={{ gap: Spacing.md, alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}><NumField label="One batch makes" required min={1} value={draft.servings} onChange={(servings) => set({ servings })} /></View>
          <View style={{ flex: 1 }}><Field label="Sold by the" maxLength={30} value={draft.unitName} onChangeText={(unitName) => set({ unitName })} placeholder="piece" /></View>
        </Row>
      </Card>

      <Card>
        <T kind="h2">Ingredients</T>
        <T kind="small" muted>{draft.lines.length ? 'For one batch. Tap one to change it.' : 'Add what goes into one batch, and Margo works out the cost.'}</T>
        {draft.lines.map((l, at) => {
          const lc = c.lines[at];
          const name = lc?.ing?.name ?? 'Missing ingredient';
          const note = lc?.err === 'missing' ? 'It was deleted. Tap to replace it.' : lc?.err === 'convert' ? (lc.ing && !unitsFit(l.unit, lc.ing) ? 'You buy this another way now. Tap to enter the amount again.' : 'Tap to add the grams in one cup.') : `${qty(l.qty)} ${UNITS[l.unit].label}`;
          return <LinkRow key={`${l.ingId}-${at}`} bad={!!lc?.err} title={name} note={note} value={lc?.err ? '–' : money(lc?.cost ?? 0, cur)} onPress={() => setEditing({ list: 'lines', at })} />;
        })}
        <AddButton count={draft.lines.length} max={LIMITS.lines} kind={draft.lines.length ? 'secondary' : 'primary'} title="+ Add ingredient" onPress={() => setEditing({ list: 'lines', at: null })} />
      </Card>

      <Card>
        <T kind="h2">Packaging</T>
        {draft.packs.length ? null : <T kind="small" muted>Boxes, cups, bags or stickers for each {unit}.</T>}
        {draft.packs.map((p, at) => {
          const pc = c.packs[at];
          return (
            <LinkRow
              key={`${p.ingId}-${at}`}
              bad={!!pc?.err}
              title={pc?.ing?.name ?? 'Missing packaging'}
              note={pc?.err ? 'It was deleted. Tap to replace it.' : `${qty(p.qty)} for each ${unit}`}
              value={pc?.err ? '–' : money(pc?.cost ?? 0, cur)}
              onPress={() => setEditing({ list: 'packs', at })}
            />
          );
        })}
        <AddButton count={draft.packs.length} max={LIMITS.packs} title="+ Add packaging" onPress={() => setEditing({ list: 'packs', at: null })} />
      </Card>

      {c.empty ? (
        <Card>
          <T kind="h2">Cost and price</T>
          <T muted>Add an ingredient to see your cost and a suggested price.</T>
        </Card>
      ) : (
        <>
          <Card>
            <T kind="label" muted>{full ? costLabel : `Ingredients and packaging per ${unit}`}</T>
            <BigMoney value={c.perPc} currency={cur} />
            {c.parts.filter((p) => p.amount > 0).map((p) => (
              <Stat key={p.key} label={p.label} value={money(p.amount, cur)} />
            ))}
            {c.errors ? (
              <T style={{ color: t.bad, marginTop: Spacing.sm }}>
                This cost is too low. {c.errors === 1 ? 'One item' : `${c.errors} items`} above can’t be counted yet.
              </T>
            ) : null}
          </Card>

          <Card style={{ gap: Spacing.md }}>
            <T kind="h2">Price</T>
            {c.errors ? (
              <T muted>Fix the items marked above to see a suggested price.</T>
            ) : (
              <>
                <View>
                  <T kind="label" muted>Suggested price per {unit}</T>
                  <BigMoney value={c.suggested} currency={cur} whole />
                </View>
                {c.price !== c.suggested ? (
                  <Button title={`Use ${price(c.suggested, cur)}`} onPress={() => set({ price: c.suggested })} />
                ) : null}
              </>
            )}
            <NumField
              label={whole ? 'Profit margin you want' : 'Share of the price to keep'}
              hint={words(draft.modeVal, cur)}
              suffix="%"
              required
              max={90}
              maxNote="90% is the most Margo can use. Costs need the rest."
              value={draft.modeVal}
              onChange={(modeVal) => set({ modeVal })}
            />
            <NumField label={`Your price per ${unit}`} currency={cur} value={draft.price} onChange={(p) => set({ price: p })} />
            {c.price > 0 && !c.errors ? (
              <View>
                <Stat label={whole ? `Profit per ${unit}` : `Left from each ${unit}`} value={money(c.profit, cur)} tone={c.profit < 0 ? 'bad' : 'ok'} />
                <Stat label={whole ? 'Margin' : 'You keep'} value={pct(c.margin)} />
                {c.breakEven != null ? <Stat label="Sell this many to cover the batch" value={qty(c.breakEven)} /> : null}
                <T kind="small" muted>{words(c.margin, cur)}</T>
              </View>
            ) : null}
          </Card>
        </>
      )}

      {hasExtras ? (
        <Card style={{ gap: Spacing.md }}>
          <T kind="h2">Gas, labor and bills</T>
          {!full ? (
            <>
              <T muted>Not counted yet. Add them to see the full cost and your real profit.</T>
              <Button kind="secondary" title="+ Add gas, labor and bills" onPress={() => setFull(true)} />
            </>
          ) : (
            <>
              <Toggle label="Count these in the cost" value onValueChange={() => setFull(false)} />
              <Row style={{ gap: Spacing.md, alignItems: 'flex-start' }}>
                <View style={{ flex: 1 }}><NumField label="Cooking time" hint="Uses gas" suffix="min" value={draft.gasMin} onChange={(gasMin) => set({ gasMin })} /></View>
                <View style={{ flex: 1 }}><NumField label="Work time" hint="Uses wages" suffix="min" value={draft.laborMin} onChange={(laborMin) => set({ laborMin })} /></View>
              </Row>
              {draft.others.map((o, at) => {
                const patch = (p: Partial<typeof o>) => set({ others: draft.others.map((x, k) => (k === at ? { ...x, ...p } : x)) });
                return (
                  <View key={at} style={{ gap: Spacing.xs }}>
                    <Row style={{ gap: Spacing.md, alignItems: 'flex-start' }}>
                      <View style={{ flex: 3 }}><Field label="Other cost" maxLength={60} value={o.name} onChangeText={(name) => patch({ name })} placeholder="e.g. Fare to the market" /></View>
                      <View style={{ flex: 2 }}><NumField label="Per batch" currency={cur} value={o.amount} onChange={(amount) => patch({ amount })} /></View>
                    </Row>
                    <Button small kind="plain" title="Remove" accessibilityLabel={`Remove ${o.name || 'other cost'}`} style={{ alignSelf: 'flex-end' }} onPress={() => removeAt('others', at, o.name || 'Other cost')} />
                  </View>
                );
              })}
              <Button kind="secondary" title="+ Add other cost" onPress={() => set({ others: [...draft.others, { name: '', amount: 0 }] })} />
              <View>
                {bills > 0 && ask ? <SalesQuestion value={{ ...book.settings, ...sales }} onChange={(p) => setSales((x) => ({ ...x, ...p }))} /> : null}
                {bills > 0 && !(ask && book.settings.salesKnown === false) ? (
                  <T kind="small" muted style={{ marginTop: ask ? Spacing.sm : 0 }}>
                    {c.billsOut
                      ? `Monthly bills of ${price(bills, cur)} are not in this cost. Home shows how many to sell each day to cover them.`
                      : `Monthly bills of ${price(bills, cur)} are shared across the ${qty(book.settings.monthlyUnits)} pieces you sell in a month.`}
                  </T>
                ) : null}
                {book.settings.ratesChecked ? null : (
                  <T style={{ marginTop: Spacing.xs }}>
                    {noRates
                      ? 'Your gas and wage amounts are at zero, so time adds nothing yet.'
                      : `The bills are typical amounts, not yours. So are ${price(book.settings.lpgPrice, cur)} for a gas tank and ${price(book.settings.wageDay, cur)} for a day of work. Change them to yours.`}
                  </T>
                )}
                <Button small kind={book.settings.ratesChecked ? 'plain' : 'secondary'} title={noRates ? 'Add my amounts ›' : 'Check my amounts ›'} style={{ marginTop: Spacing.sm }} onPress={() => router.push('/costs')} />
              </View>
              {c.empty || c.errors ? null : (
                <View>
                  <Stat strong label={costLabel} value={money(c.perPc, cur)} />
                  <Stat label="Suggested price" value={price(c.suggested, cur)} />
                </View>
              )}
            </>
          )}
        </Card>
      ) : null}

      {!c.empty && !c.errors && c.channels.some((ch) => ch.fee > 0) ? (
        <Card>
          <T kind="h2">Where you sell</T>
          {c.channels.map((ch, at) => (
            <Stat key={at} label={`${ch.name}${ch.fee ? ` (${ch.fee}% fee)` : ''}`} value={price(ch.suggested, cur)} />
          ))}
          <T kind="small" muted>Each price leaves you the same amount per {unit} after the fee.</T>
          <Button small kind="plain" title="Change places and fees ›" onPress={() => router.push('/channels')} />
        </Card>
      ) : null}

      <Card>
        <T kind="h2">How to make it</T>
        <StepsEditor
          steps={draft.steps ?? []}
          gasMin={full ? draft.gasMin : 0}
          laborMin={full ? draft.laborMin : 0}
          onChange={(steps) => set({ steps })}
          onRemove={(i) => removeAt('steps', i, `Step ${i + 1}`)}
          onUseTimes={({ all, stove }) => setDraft((d) => withFullCost({ ...(d ?? draft), laborMin: all, gasMin: stove }, true, book.settings))}
        />
      </Card>

      {saved ? <Button kind="danger" title="Delete recipe" onPress={del} /> : null}

      {editing ? (
        <LineSheet
          kind={editing.list === 'lines' ? 'ing' : 'pack'}
          soldBy={unit}
          line={line}
          onClose={() => setEditing(null)}
          onRemove={() => {
            const { list, at } = editing;
            setEditing(null);
            if (at != null) removeAt(list, at, (list === 'lines' ? c.lines : c.packs)[at]?.ing?.name ?? 'Item');
          }}
          onSave={(l) => {
            const { list, at } = editing;
            const row = list === 'lines' ? l : { ingId: l.ingId, qty: l.qty };
            const rows = draft[list];
            set({ [list]: at == null ? [...rows, row] : rows.map((x, k) => (k === at ? row : x)) });
            setEditing(null);
          }}
        />
      ) : null}
    </Screen>
  );
}
