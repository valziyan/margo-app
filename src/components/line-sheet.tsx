/** Adds an ingredient or packaging to a recipe, or changes one that is already there. */
import { useState } from 'react';
import { View } from 'react-native';

import { blankIngredient, IngredientForm } from '@/components/ingredient-form';
import { Sheet } from '@/components/sheet';
import { Button, Card, Choices, Field, LinkRow, NumField, Stat, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { costPerBase, num, toBase, unitsFit } from '@/core/costing';
import type { Ingredient, UnitId } from '@/core/types';
import { BASE_LABEL, UNIT_ORDER, UNITS } from '@/core/units';
import { useBook } from '@/data/book';
import { money, unitMoney } from '@/lib/format';

export interface LineDraft {
  ingId: string;
  qty: number;
  unit: UnitId;
}

interface Props {
  kind: Ingredient['kind'];
  /** What one sale is called, e.g. "box". Packaging is counted per sale. */
  soldBy: string;
  /** The line being changed, or undefined to add one. */
  line?: LineDraft;
  onSave: (l: LineDraft) => void;
  onRemove?: () => void;
  onClose: () => void;
}

/** Unit to measure in by default: people buy a kilo but cook with grams. */
const cookingUnit = (i: Ingredient): UnitId => ({ m: 'g', v: 'ml', c: 'pc' } as const)[UNITS[i.unit].d];

export function LineSheet({ kind, soldBy, line, onSave, onRemove, onClose }: Props) {
  const { book, saveIngredient } = useBook();
  const cur = book.settings.currency;
  const pack = kind === 'pack';
  const word = pack ? 'packaging' : 'ingredient';
  const known = line && book.ingredients.find((i) => i.id === line.ingId);
  const [item, setItem] = useState<Ingredient | null>(known ?? null);
  // With nothing to choose from, go straight to adding the first one.
  const none = !book.ingredients.some((i) => i.kind === kind);
  const [creating, setCreating] = useState(none && !line);
  const [q, setQ] = useState('');
  // Bought by weight before and by the piece now, or the other way around: the old amount means nothing.
  const outdated = !!line && !!known && !unitsFit(line.unit, known);
  const [amount, setAmount] = useState(outdated ? 0 : line?.qty ?? (pack ? 1 : 0));
  const [unit, setUnit] = useState<UnitId>(outdated ? cookingUnit(known) : line?.unit ?? 'g');
  const [tried, setTried] = useState(false);

  const choose = (i: Ingredient) => {
    setItem(i);
    setCreating(false);
    // Replacing a deleted item keeps the amount when the unit still fits.
    if (!line || (toBase(1, unit, i) == null)) setUnit(cookingUnit(i));
    if (line && !unitsFit(unit, i)) setAmount(0);
  };

  if (creating) {
    return (
      <Sheet title={`New ${word}`} onClose={onClose}>
        <IngredientForm start={blankIngredient(q.trim(), kind)} isNew fixedKind saveLabel="Save and continue" onSaved={choose} />
        {none ? null : <Button kind="plain" title="‹ Back to the list" onPress={() => setCreating(false)} />}
      </Sheet>
    );
  }

  if (!item) {
    const found = book.ingredients
      .filter((i) => i.kind === kind && i.name.toLowerCase().includes(q.trim().toLowerCase()))
      .sort((a, b) => a.name.localeCompare(b.name));
    return (
      <Sheet title={line ? `Replace the missing ${word}` : `Add ${word}`} onClose={onClose}>
        <Field label="Search" value={q} onChangeText={setQ} placeholder={pack ? 'e.g. box' : 'e.g. flour'} autoCorrect={false} />
        <Button kind="secondary" title={q.trim() ? `+ New: “${q.trim()}”` : `+ New ${word}`} onPress={() => setCreating(true)} />
        {found.length ? (
          <Card>
            {found.map((i, at) => (
              <LinkRow key={i.id} first={!at} title={i.name} note={`${money(i.price, cur)} per ${i.qty} ${UNITS[i.unit].label}`} onPress={() => choose(i)} />
            ))}
          </Card>
        ) : (
          <T muted>{q.trim() ? `Nothing on your list matches “${q.trim()}”.` : `You have no ${pack ? 'packaging' : 'ingredients'} on your list yet.`}</T>
        )}
        {line && onRemove ? <Button kind="danger" title="Remove from recipe" onPress={onRemove} /> : null}
      </Sheet>
    );
  }

  const own = UNITS[item.unit].d;
  const units = UNIT_ORDER.filter((u) => UNITS[u].d === own || (own !== 'c' && UNITS[u].d !== 'c'));
  const needsCup = !pack && UNITS[unit].d !== own;
  const perBase = costPerBase(item);
  const base = toBase(amount, pack ? item.unit : unit, item);
  // Packaging is always counted in pieces.
  const cost = perBase == null ? null : pack ? perBase * amount : base == null ? null : perBase * base;
  const error = !(amount > 0) ? 'Enter how much you use.' : null;

  const save = () => {
    setTried(true);
    if (error || (needsCup && !(num(item.gPerCup) > 0))) return;
    onSave({ ingId: item.id, qty: amount, unit: pack ? 'pc' : unit });
  };

  return (
    <Sheet title={item.name} onClose={onClose}>
      {perBase != null ? <T muted>{unitMoney(perBase, cur)} per {BASE_LABEL[own]}</T> : null}
      <NumField
        label={pack ? `How many for one ${soldBy}` : 'How much one batch uses'}
        value={amount}
        onChange={setAmount}
        suffix={pack ? 'pc' : UNITS[unit].label}
        error={tried ? error : null}
        autoFocus={!line}
      />
      {!pack ? <Choices label="Unit" options={units.map((u) => ({ key: u, label: UNITS[u].label }))} value={unit} onChange={setUnit} /> : null}
      {needsCup ? (
        <NumField
          label={`Grams in one cup of ${item.name}`}
          hint={`You buy this by ${own === 'm' ? 'weight' : 'volume'}, so Margo needs this once. For example, sugar is about 200 g and flour about 120 g.`}
          suffix="g"
          value={num(item.gPerCup)}
          onChange={(gPerCup) => setItem({ ...item, gPerCup })}
          error={tried && !(num(item.gPerCup) > 0) ? 'Enter the grams in one cup.' : null}
        />
      ) : null}
      {cost != null && amount > 0 ? <Stat strong label={pack ? `Adds to each ${soldBy}` : 'Adds to the batch'} value={money(cost, cur)} /> : null}
      <Button
        title={line ? 'Done' : 'Add to recipe'}
        onPress={() => {
          if (needsCup && num(item.gPerCup) > 0) saveIngredient(item);
          save();
        }}
      />
      <View style={{ gap: Spacing.sm }}>
        {!line ? <Button kind="plain" title="‹ Pick something else" onPress={() => setItem(null)} /> : null}
        {line && onRemove ? <Button kind="danger" title="Remove from recipe" onPress={onRemove} /> : null}
      </View>
    </Sheet>
  );
}
