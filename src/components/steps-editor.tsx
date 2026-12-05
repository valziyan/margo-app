/**
 * Cooking guide for a recipe: write, reorder and delete steps. Times are optional: a step shows
 * "+ time" until the person adds minutes, and can be marked as using the stove.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, TextInput, View } from 'react-native';

import { Button, T } from '@/components/ui';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { num, stepTimes } from '@/core/costing';
import type { RecipeStep } from '@/core/types';
import { useTheme } from '@/hooks/use-theme';
import { qty } from '@/lib/format';

interface Props {
  steps: RecipeStep[];
  gasMin: number;
  laborMin: number;
  /** Update while typing. */
  onChange: (s: RecipeStep[]) => void;
  /** Save (on blur, reorder, delete or toggle). */
  onCommit: (s: RecipeStep[]) => void;
  /** Copy the step times into the costing's cooking and work minutes. */
  onUseTimes: (t: { all: number; stove: number }) => void;
}

export function StepsEditor({ steps, gasMin, laborMin, onChange, onCommit, onUseTimes }: Props) {
  const t = useTheme();
  // Steps where the person tapped "+ time" but has not typed minutes yet.
  const [timing, setTiming] = useState<Set<number>>(new Set());
  // Minutes as typed, so "1." stays on screen while typing.
  const [minText, setMinText] = useState<Record<number, string>>({});
  const patch = (i: number, p: Partial<RecipeStep>) => steps.map((s, k) => (k === i ? { ...s, ...p } : s));
  const reset = () => {
    setTiming(new Set());
    setMinText({});
  };
  const move = (i: number, j: number) => {
    const next = [...steps];
    [next[i], next[j]] = [next[j], next[i]];
    reset();
    onCommit(next);
  };
  const total = stepTimes({ steps });
  const matches = num(gasMin) === total.stove && num(laborMin) === total.all;

  return (
    <View style={{ gap: Spacing.md }}>
      {!steps.length ? (
        <T muted>Write down how you make it, one step at a time, so anyone helping you cooks it the same way.</T>
      ) : null}
      {steps.map((step, i) => {
        const timed = timing.has(i) || num(step.min) > 0;
        return (
          <View key={i} style={styles.row}>
            <View style={[styles.num, { backgroundColor: t.accent }]}>
              <T style={{ color: t.onAccent, fontFamily: Fonts.headingBold }}>{i + 1}</T>
            </View>
            <View style={{ flex: 1, gap: Spacing.xs }}>
              <TextInput
                multiline
                value={step.text}
                placeholder="e.g. Mix the pork and vegetables"
                placeholderTextColor={t.muted}
                accessibilityLabel={`Step ${i + 1}`}
                onChangeText={(v) => onChange(patch(i, { text: v }))}
                onBlur={() => onCommit(steps)}
                style={[styles.input, { color: t.ink, backgroundColor: t.field, borderColor: t.line }]}
              />
              {timed ? (
                <View style={styles.timeRow}>
                  <TextInput
                    keyboardType="decimal-pad"
                    value={minText[i] ?? (step.min ? String(step.min) : '')}
                    placeholder="0"
                    placeholderTextColor={t.muted}
                    accessibilityLabel={`Minutes for step ${i + 1}`}
                    onChangeText={(v) => {
                      setMinText({ ...minText, [i]: v });
                      onChange(patch(i, { min: num(v) }));
                    }}
                    onBlur={() => {
                      const { [i]: _, ...rest } = minText;
                      setMinText(rest);
                      onCommit(steps);
                    }}
                    style={[styles.min, { color: t.ink, backgroundColor: t.field, borderColor: t.line }]}
                  />
                  <T kind="label">min</T>
                  <Switch
                    value={!!step.stove}
                    onValueChange={(v) => onCommit(patch(i, { stove: v }))}
                    trackColor={{ true: t.accent }}
                    accessibilityLabel={`Step ${i + 1} is on the stove`}
                  />
                  <T kind="small">On the stove</T>
                </View>
              ) : (
                <Pressable accessibilityRole="button" onPress={() => setTiming(new Set(timing).add(i))} hitSlop={6}>
                  <T kind="small" style={{ color: t.accentDeep, fontFamily: Fonts.bodyBold }}>+ time (optional)</T>
                </Pressable>
              )}
            </View>
            <View style={{ gap: 4 }}>
              <IconBtn label={`Move step ${i + 1} up`} glyph="▲" disabled={i === 0} onPress={() => move(i, i - 1)} />
              <IconBtn label={`Move step ${i + 1} down`} glyph="▼" disabled={i === steps.length - 1} onPress={() => move(i, i + 1)} />
              <IconBtn label={`Delete step ${i + 1}`} glyph="✕" onPress={() => { reset(); onCommit(steps.filter((_, k) => k !== i)); }} />
            </View>
          </View>
        );
      })}

      {total.all > 0 ? (
        <View style={[styles.sum, { backgroundColor: t.field }]}>
          <T>
            Steps take <T style={{ fontFamily: Fonts.bodyBlack }}>{qty(total.all)} min</T>
            {total.stove ? <>, <T style={{ fontFamily: Fonts.bodyBlack }}>{qty(total.stove)} min</T> on the stove</> : null}.
          </T>
          {matches ? (
            <T kind="small" muted>Your cooking and work minutes match these steps.</T>
          ) : (
            <>
              <T kind="small" muted>Your costing uses {qty(num(gasMin))} min of cooking and {qty(num(laborMin))} min of work.</T>
              <Button small title="Use the step times" onPress={() => onUseTimes(total)} />
            </>
          )}
        </View>
      ) : null}

      <Button small kind="secondary" title="+ Add a step" onPress={() => onChange([...steps, { text: '' }])} />
    </View>
  );
}

function IconBtn({ label, glyph, disabled, onPress }: { label: string; glyph: string; disabled?: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={[styles.icon, { backgroundColor: t.field, opacity: disabled ? 0.35 : 1 }]}>
      <T kind="small">{glyph}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  num: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  input: { minHeight: 48, borderWidth: 2, borderRadius: Radius.sm, paddingHorizontal: Spacing.md, paddingVertical: 10, fontFamily: Fonts.bodyBold, fontSize: 16, textAlignVertical: 'top' },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flexWrap: 'wrap' },
  min: { width: 64, minHeight: 40, borderWidth: 2, borderRadius: Radius.sm, paddingHorizontal: 8, textAlign: 'center', fontFamily: Fonts.bodyBold, fontSize: 16 },
  sum: { borderRadius: Radius.md, padding: Spacing.md, gap: Spacing.sm },
  icon: { width: 34, height: 28, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
