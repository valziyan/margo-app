/** Cooking steps for a recipe: write, reorder and delete, one step per box. */
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button, T } from '@/components/ui';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function StepsEditor({ steps, onChange, onCommit }: { steps: string[]; onChange: (s: string[]) => void; onCommit: (s: string[]) => void }) {
  const t = useTheme();
  const move = (i: number, j: number) => {
    const next = [...steps];
    [next[i], next[j]] = [next[j], next[i]];
    onCommit(next);
  };
  return (
    <View style={{ gap: Spacing.md }}>
      {!steps.length ? (
        <T muted>Write down how you make it, one step at a time, so anyone helping you cooks it the same way.</T>
      ) : null}
      {steps.map((text, i) => (
        <View key={i} style={styles.row}>
          <View style={[styles.num, { backgroundColor: t.coral }]}>
            <T style={{ color: t.onAccent, fontFamily: Fonts.headingBold }}>{i + 1}</T>
          </View>
          <TextInput
            multiline
            value={text}
            placeholder="e.g. Mix the pork and vegetables"
            placeholderTextColor={t.muted}
            accessibilityLabel={`Step ${i + 1}`}
            onChangeText={(v) => onChange(steps.map((s, k) => (k === i ? v : s)))}
            onBlur={() => onCommit(steps)}
            style={[styles.input, { color: t.ink, backgroundColor: t.field, borderColor: t.line }]}
          />
          <View style={{ gap: 4 }}>
            <IconBtn label={`Move step ${i + 1} up`} glyph="▲" disabled={i === 0} onPress={() => move(i, i - 1)} />
            <IconBtn label={`Move step ${i + 1} down`} glyph="▼" disabled={i === steps.length - 1} onPress={() => move(i, i + 1)} />
            <IconBtn label={`Delete step ${i + 1}`} glyph="✕" onPress={() => onCommit(steps.filter((_, k) => k !== i))} />
          </View>
        </View>
      ))}
      <Button small kind="secondary" title="+ Add a step" onPress={() => onChange([...steps, ''])} />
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
  input: { flex: 1, minHeight: 48, borderWidth: 2, borderRadius: Radius.sm, paddingHorizontal: Spacing.md, paddingVertical: 10, fontFamily: Fonts.bodyBold, fontSize: 16, textAlignVertical: 'top' },
  icon: { width: 34, height: 28, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
