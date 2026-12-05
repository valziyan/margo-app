import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { StepsEditor } from '@/components/steps-editor';
import { Button, Card, Chip, Field, Row, Screen, Stat, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { calcRecipe, num } from '@/core/costing';
import type { Recipe } from '@/core/types';
import { useBook } from '@/data/book';
import { money, pct, qty } from '@/lib/format';

type NumKey = 'servings' | 'price' | 'modeVal' | 'gasMin' | 'laborMin';

export default function RecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { book, saveRecipe, remove } = useBook();
  const saved = book.recipes.find((r) => r.id === id);
  // A new recipe can open before the listener delivers it, so fall back to the saved copy until the first edit.
  const [edited, setDraft] = useState<Recipe | undefined>(undefined);
  // Number fields keep the typed text (e.g. "12.") so decimals can be entered; the number is parsed from it.
  const [texts, setTexts] = useState<Partial<Record<NumKey, string>>>({});
  const draft = edited ?? saved;
  if (!draft) {
    return (
      <Screen>
        <Button kind="plain" title="‹ Back" onPress={() => router.back()} />
        <T>This recipe was deleted.</T>
      </Screen>
    );
  }
  const cur = book.settings.currency;
  const c = calcRecipe(book, draft);
  const unit = draft.unitName || 'piece';

  // Edits update the draft at once (so the numbers move as you type) and save when a field loses focus.
  const set = (patch: Partial<Recipe>) => setDraft({ ...draft, ...patch });
  const commit = () => saveRecipe(draft);
  const numField = (key: NumKey) => ({
    value: texts[key] ?? (draft[key] ? String(draft[key]) : ''),
    onChangeText: (v: string) => {
      setTexts({ ...texts, [key]: v });
      set({ [key]: num(v) });
    },
    onBlur: () => {
      setTexts({ ...texts, [key]: undefined });
      commit();
    },
    keyboardType: 'decimal-pad' as const,
  });

  const del = () =>
    Alert.alert('Delete this recipe?', draft.name || 'Untitled recipe', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { remove('recipes', draft.id); router.back(); } },
    ]);

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Button kind="plain" small title="‹ Recipes" onPress={() => router.back()} />
        <Chip status={c.status} />
      </Row>

      <Card style={{ gap: Spacing.md }}>
        <Field label="Product name" value={draft.name} onChangeText={(v) => set({ name: v })} onBlur={commit} placeholder="e.g. Pork siomai" />
        <Row style={{ gap: Spacing.md }}>
          <View style={{ flex: 1 }}><Field label="One batch makes" {...numField('servings')} /></View>
          <View style={{ flex: 1 }}><Field label="Sold by the" value={draft.unitName} onChangeText={(v) => set({ unitName: v })} onBlur={commit} placeholder="piece" /></View>
        </Row>
      </Card>

      <Card>
        <T kind="label" muted>Cost per {unit}</T>
        <T kind="big">{money(c.perPc, cur)}</T>
        {c.parts.filter((p) => p.amount > 0).map((p) => (
          <Stat key={p.key} label={p.label} value={money(p.amount, cur)} />
        ))}
        {c.errors ? <T kind="small" style={{ marginTop: Spacing.sm }}>Some ingredients can’t convert units. Check grams per cup.</T> : null}
      </Card>

      <Card style={{ gap: Spacing.md }}>
        <T kind="h2">Price</T>
        <Field label={`Profit margin you want`} suffix="%" {...numField('modeVal')} />
        <Stat label="Suggested price" value={money(c.suggested, cur, 0)} strong />
        <Field label={`Your price per ${unit}`} prefix={cur} {...numField('price')} />
        {c.price > 0 ? (
          <>
            <Stat label={`Profit per ${unit}`} value={money(c.profit, cur)} tone={c.profit < 0 ? 'bad' : 'ok'} />
            <Stat label="Margin" value={pct(c.margin)} />
            {c.breakEven != null ? <Stat label="Sell this many to cover the batch" value={qty(c.breakEven)} /> : null}
          </>
        ) : null}
        {c.price !== c.suggested && c.suggested > 0 ? (
          <Button small kind="secondary" title={`Use ${money(c.suggested, cur, 0)}`} onPress={() => { const next = { ...draft, price: c.suggested }; setTexts({ ...texts, price: undefined }); setDraft(next); saveRecipe(next); }} />
        ) : null}
      </Card>

      {c.channels.length > 1 ? (
        <Card>
          <T kind="h2">Where you sell</T>
          {c.channels.map((ch) => (
            <Stat key={ch.name} label={`${ch.name}${ch.fee ? ` (${ch.fee}% fee)` : ''}`} value={money(ch.suggested, cur, 0)} />
          ))}
          <T kind="small" muted>Each price keeps the same profit per {unit} after the channel’s fee.</T>
        </Card>
      ) : null}

      <Card>
        <T kind="h2">Ingredients</T>
        {draft.lines.length ? draft.lines.map((l, ix) => {
          const lc = c.lines[ix];
          return <Stat key={`${l.ingId}-${ix}`} label={`${lc?.ing?.name ?? 'Missing ingredient'} · ${qty(l.qty)} ${l.unit}`} value={money(lc?.cost ?? 0, cur)} />;
        }) : <T muted>No ingredients yet.</T>}
        <Row style={{ gap: Spacing.md, marginTop: Spacing.sm }}>
          <View style={{ flex: 1 }}><Field label="Cooking minutes (gas)" {...numField('gasMin')} /></View>
          <View style={{ flex: 1 }}><Field label="Work minutes (labor)" {...numField('laborMin')} /></View>
        </Row>
      </Card>

      <Card>
        <T kind="h2">How to make it</T>
        <StepsEditor
          steps={draft.steps ?? []}
          gasMin={draft.gasMin}
          laborMin={draft.laborMin}
          onChange={(steps) => set({ steps })}
          onUseTimes={({ all, stove }) => {
            const next = { ...draft, laborMin: all, gasMin: stove };
            setTexts({ ...texts, gasMin: undefined, laborMin: undefined });
            setDraft(next);
            saveRecipe(next);
          }}
          onCommit={(steps) => {
            const next = { ...draft, steps };
            setDraft(next);
            saveRecipe(next);
          }}
        />
      </Card>

      <Button kind="secondary" title="Delete recipe" onPress={del} />
    </Screen>
  );
}
