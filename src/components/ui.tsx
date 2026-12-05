/** Small building blocks in the Margo (Upcrew) style. */
import type { ReactNode } from 'react';
import {
  Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
  type PressableProps, type StyleProp, type TextInputProps, type TextProps, type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import type { Status } from '@/core/types';
import { STATUS_LABEL } from '@/core/costing';
import { useTheme } from '@/hooks/use-theme';

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const t = useTheme();
  const body = <View style={styles.inner}>{children}</View>;
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: t.page }}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {body}
        </ScrollView>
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

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: t.card, boxShadow: `0 5px 0 ${t.cardEdge}` }, style]}>{children}</View>
  );
}

export function Button({
  title, kind = 'primary', small, ...rest
}: PressableProps & { title: string; kind?: 'primary' | 'secondary' | 'plain'; small?: boolean }) {
  const t = useTheme();
  const bg = kind === 'primary' ? t.accent : kind === 'secondary' ? t.card : 'transparent';
  const edge = kind === 'primary' ? t.accentDeep : kind === 'secondary' ? t.cardEdge : 'transparent';
  const fg = kind === 'primary' ? t.onAccent : t.ink;
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.btn,
        small && styles.btnSmall,
        { backgroundColor: bg, boxShadow: pressed || kind === 'plain' ? 'none' : `0 4px 0 ${edge}` },
        pressed && { transform: [{ translateY: 3 }] },
        rest.disabled && { opacity: 0.5 },
      ]}
      {...rest}>
      <Text style={[styles.btnText, small && { fontSize: 14 }, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function Chip({ status }: { status: Status }) {
  const t = useTheme();
  const map = { ok: [t.okBg, t.ok], low: [t.lowBg, t.low], loss: [t.badBg, t.bad], none: [t.noneBg, t.muted] } as const;
  const [bg, fg] = map[status];
  return (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      <Text style={[styles.chipText, { color: fg }]}>{STATUS_LABEL[status]}</Text>
    </View>
  );
}

export function Field({ label, hint, prefix, suffix, ...rest }: TextInputProps & { label: string; hint?: string; prefix?: string; suffix?: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: Spacing.xs }}>
      <T kind="label">{label}</T>
      {hint ? <T kind="small" muted>{hint}</T> : null}
      <View style={[styles.field, { backgroundColor: t.field, borderColor: t.line }]}>
        {prefix ? <T muted>{prefix}</T> : null}
        <TextInput
          placeholderTextColor={t.muted}
          style={[styles.input, { color: t.ink }]}
          accessibilityLabel={label}
          {...rest}
        />
        {suffix ? <T muted>{suffix}</T> : null}
      </View>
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
  btn: { borderRadius: Radius.pill, paddingVertical: 14, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center' },
  btnSmall: { paddingVertical: 8, paddingHorizontal: 14 },
  btnText: { fontFamily: Fonts.bodyBlack, fontSize: 16 },
  chip: { borderRadius: Radius.pill, paddingVertical: 4, paddingHorizontal: 10, alignSelf: 'flex-start' },
  chipText: { fontFamily: Fonts.bodyBold, fontSize: 12 },
  field: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, borderWidth: 2, borderRadius: Radius.sm, paddingHorizontal: Spacing.md },
  input: { flex: 1, fontFamily: Fonts.bodyBold, fontSize: 16, paddingVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
});
