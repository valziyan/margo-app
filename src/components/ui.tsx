/** Small building blocks in the Margo (Upcrew) style. */
import { useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
  type PressableProps, type StyleProp, type TextInputProps, type TextProps, type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { LIMITS } from '@/core/limits';
import type { Status } from '@/core/types';
import { num, statusLabel } from '@/core/costing';
import { amountOf } from '@/core/currency';
import { useTheme } from '@/hooks/use-theme';
import { amountText, symbolOf } from '@/lib/format';

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const t = useTheme();
  const body = <View style={styles.inner}>{children}</View>;
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: t.page }}>
      {scroll ? (
        // Expo apps are edge to edge, so on both platforms the page has to make room for the keyboard itself.
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
            {body}
          </ScrollView>
        </KeyboardAvoidingView>
      ) : (
        body
      )}
    </SafeAreaView>
  );
}

type TextKind = 'title' | 'h2' | 'body' | 'small' | 'label' | 'big';

export function T({ kind = 'body', muted, style, ...rest }: TextProps & { kind?: TextKind; muted?: boolean }) {
  const t = useTheme();
  return <Text style={[styles[kind], { color: muted ? t.muted : t.ink }, style]} {...rest} />;
}

/** A large amount. The heading font has no ₱, ₫ or ₹, so the symbol is set in the body font. */
export function BigMoney({ value, currency, whole }: { value: number; currency: string; whole?: boolean }) {
  const dp = whole && Number.isInteger(Math.round(value * 1000) / 1000) ? 0 : undefined;
  return (
    <T kind="big">
      {value < 0 ? '−' : ''}
      <Text style={{ fontFamily: Fonts.bodyBlack }}>{symbolOf(currency)}</Text>
      {amountText(value, currency, dp)}
    </T>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: t.card, boxShadow: `0 5px 0 ${t.cardEdge}` }, style]}>{children}</View>
  );
}

export function Button({
  title, kind = 'primary', small, style, ...rest
}: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; title: string; kind?: 'primary' | 'secondary' | 'danger' | 'plain'; small?: boolean }) {
  const t = useTheme();
  const raised = kind === 'primary';
  const bg = raised ? t.accent : kind === 'plain' ? 'transparent' : t.card;
  const border = kind === 'secondary' ? t.edge : kind === 'danger' ? t.bad : 'transparent';
  const fg = raised ? t.onAccent : kind === 'danger' ? t.bad : t.ink;
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.btn,
        small && styles.btnSmall,
        { backgroundColor: bg, borderColor: border, boxShadow: raised && !pressed ? `0 4px 0 ${t.accentDeep}` : 'none' },
        pressed && (raised ? { transform: [{ translateY: 3 }] } : { opacity: 0.6 }),
        rest.disabled && { opacity: 0.5 },
        style,
      ]}
      {...rest}>
      <Text style={[styles.btnText, small && { fontSize: 14 }, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

/** Adds a row to a list. When the list is full it says so, because the database refuses a longer one. */
export function AddButton({ count, max, ...rest }: Omit<Parameters<typeof Button>[0], 'disabled'> & { count: number; max: number }) {
  const full = count >= max;
  return (
    <>
      <Button kind="secondary" {...rest} disabled={full} />
      {full ? <T kind="small" muted>This list can hold up to {max}. Remove one to add another.</T> : null}
    </>
  );
}

export function Chip({ status, simple }: { status: Status; simple?: boolean }) {
  const t = useTheme();
  const map = { ok: [t.okBg, t.ok], low: [t.lowBg, t.low], loss: [t.badBg, t.bad], none: [t.noneBg, t.muted], incomplete: [t.lowBg, t.low] } as const;
  const [bg, fg] = map[status];
  return (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      <Text style={[styles.chipText, { color: fg }]}>{statusLabel(status, simple)}</Text>
    </View>
  );
}

type FieldProps = TextInputProps & { label: string; hint?: string; prefix?: string; suffix?: string; error?: string | null };

export function Field({ label, hint, prefix, suffix, error, ...rest }: FieldProps) {
  const t = useTheme();
  return (
    <View style={{ gap: Spacing.xs }}>
      <T kind="label">{label}</T>
      {hint ? <T kind="small" muted>{hint}</T> : null}
      <View style={[styles.field, { backgroundColor: t.field, borderColor: error ? t.bad : t.edge }]}>
        {prefix ? <T muted style={styles.affix}>{prefix}</T> : null}
        <TextInput
          placeholderTextColor={t.muted}
          style={[styles.input, { color: t.ink }]}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          {...rest}
        />
        {suffix ? <T muted style={styles.affix}>{suffix}</T> : null}
      </View>
      {error ? <T kind="small" accessibilityLiveRegion="polite" style={{ color: t.bad, fontFamily: Fonts.bodyBold }}>{error}</T> : null}
    </View>
  );
}

/** Shown when an amount is more than the database takes. */
export const tooMuch = (max: number) => `The most you can enter is ${max.toLocaleString('en-US')}.`;

/**
 * A number the person types. It keeps the typed text (such as "12.") until they leave the field.
 * With `required`, an empty field keeps the last good number instead of turning into zero.
 */
export function NumField({
  value, onChange, max = LIMITS.amount, min = 0, required, showZero, error, maxNote, currency, ...rest
}: Omit<FieldProps, 'value' | 'onChange' | 'onChangeText'> & {
  value: number; onChange: (n: number) => void; max?: number; min?: number; required?: boolean; showZero?: boolean; maxNote?: string;
  /** For money: shows the symbol and reads the amount the way that currency is written. */
  currency?: string;
}) {
  const [text, setText] = useState<string | null>(null);
  const read = (v: string | null) => (currency ? amountOf(v, currency) : num(v));
  const typed = read(text);
  const over = text != null && typed > max;
  const missing = text != null && required && typed <= 0;
  const shown = text ?? (value || showZero ? String(value) : '');
  return (
    <Field
      keyboardType="decimal-pad"
      prefix={currency ? symbolOf(currency) : undefined}
      {...rest}
      value={shown}
      error={error ?? (over ? (maxNote ?? tooMuch(max)) : missing ? `Enter a number. Using ${value} for now.` : null)}
      onChangeText={(v) => {
        setText(v);
        const n = read(v);
        if (required && n <= 0) return;
        onChange(Math.max(n > 0 ? min : 0, Math.min(max, n)));
      }}
      onBlur={() => setText(null)}
    />
  );
}

/** One choice out of a few, as pills. */
export function Choices<K extends string>({ options, value, onChange, label }: { options: { key: K; label: string; name?: string }[]; value: K; onChange: (k: K) => void; label?: string }) {
  const t = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm }}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={o.name ?? o.label}
            onPress={() => onChange(o.key)}
            style={[styles.choice, { backgroundColor: on ? t.sky : t.field, borderColor: on ? t.skyDeep : t.edge }]}>
            <T style={{ fontFamily: Fonts.bodyBold, color: on ? t.navy : t.ink }}>{o.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A row that opens something: a settings page, an ingredient, a product. */
export function LinkRow({ title, note, value, onPress, bad, first }: { title: string; /** Top row of a card with no heading, so it needs no line above. */ first?: boolean; note?: string; value?: string; onPress: () => void; bad?: boolean }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.link, { borderColor: t.line, opacity: pressed ? 0.6 : 1 }, first && { borderTopWidth: 0 }]}>
      <View style={{ flex: 1 }}>
        <T kind="label" style={bad && { color: t.bad }}>{title}</T>
        {note ? <T kind="small" muted>{note}</T> : null}
      </View>
      {value ? <T>{value}</T> : null}
      <T muted accessibilityElementsHidden importantForAccessibility="no">›</T>
    </Pressable>
  );
}

/** A row with an on/off switch beside it. */
export function Switchable({ label, value, onValueChange, children }: { label: string; value: boolean; onValueChange: (v: boolean) => void; children: ReactNode }) {
  const t = useTheme();
  return (
    <Row>
      <View style={{ flex: 1, opacity: value ? 1 : 0.6 }}>{children}</View>
      <Switch value={value} onValueChange={onValueChange} trackColor={{ true: t.sky }} accessibilityLabel={`Count ${label}`} />
    </Row>
  );
}

/** Top of a page that was opened from another one. */
export function BackBar({ to, title, onPress, children }: { to: string; title?: string; onPress: () => void; children?: ReactNode }) {
  return (
    <View style={{ gap: Spacing.xs }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Button kind="plain" small title={`‹ ${to}`} onPress={onPress} style={{ paddingHorizontal: 0 }} />
        {children}
      </Row>
      {title ? <T kind="title">{title}</T> : null}
    </View>
  );
}

export function Toggle({ label, value, onValueChange }: { label: string; value: boolean; onValueChange: (v: boolean) => void }) {
  const t = useTheme();
  return (
    <View style={styles.row}>
      <T style={{ flex: 1 }}>{label}</T>
      <Switch value={value} onValueChange={onValueChange} trackColor={{ true: t.sky }} accessibilityLabel={label} />
    </View>
  );
}

export function Stat({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: 'bad' | 'ok' }) {
  const t = useTheme();
  return (
    <View style={[styles.row, { paddingVertical: 6 }]}>
      <T muted={!strong} style={{ flex: 1 }}>{label}</T>
      <T style={[strong && styles.strong, tone && { color: tone === 'bad' ? t.bad : t.ok }]}>{value}</T>
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: 120 },
  inner: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.lg, gap: Spacing.lg },
  title: { fontFamily: Fonts.headingBold, fontSize: 32, lineHeight: 38 },
  h2: { fontFamily: Fonts.heading, fontSize: 20, lineHeight: 26 },
  big: { fontFamily: Fonts.headingBold, fontSize: 36, lineHeight: 42 },
  body: { fontFamily: Fonts.body, fontSize: 16, lineHeight: 22 },
  small: { fontFamily: Fonts.body, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: Fonts.bodyBold, fontSize: 14, lineHeight: 20 },
  strong: { fontFamily: Fonts.bodyBlack },
  card: { borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.sm },
  btn: { minHeight: 48, borderWidth: 2, borderRadius: Radius.pill, paddingVertical: 12, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center' },
  btnSmall: { minHeight: 44, paddingVertical: 8, paddingHorizontal: 14 },
  btnText: { fontFamily: Fonts.bodyBlack, fontSize: 16 },
  chip: { borderRadius: Radius.pill, paddingVertical: 4, paddingHorizontal: 10, alignSelf: 'flex-start' },
  chipText: { fontFamily: Fonts.bodyBold, fontSize: 12 },
  field: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, borderWidth: 2, borderRadius: Radius.sm, paddingHorizontal: Spacing.md },
  affix: { flexShrink: 0 },
  input: { flex: 1, minWidth: 0, fontFamily: Fonts.bodyBold, fontSize: 16, paddingVertical: 12 },
  choice: { minHeight: 44, justifyContent: 'center', borderRadius: Radius.pill, paddingHorizontal: 14, borderWidth: 2 },
  link: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: 48, paddingVertical: Spacing.sm, borderTopWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
});
