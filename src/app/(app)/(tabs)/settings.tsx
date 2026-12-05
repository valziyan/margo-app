import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Card, Field, Row, Screen, T, Toggle } from '@/components/ui';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { num } from '@/core/costing';
import type { BusinessCost, Settings, ThemeChoice } from '@/core/types';
import { useAccount } from '@/data/account';
import { useAuth } from '@/data/auth';
import { newId, useBook } from '@/data/book';
import { useTheme } from '@/hooks/use-theme';
import { signOut } from '@/lib/firebase';

import { Initial } from '../businesses';

const THEMES: [ThemeChoice, string][] = [['light', 'Light'], ['dark', 'Dark'], ['system', 'Auto']];

const COST_TYPES: Record<BusinessCost['type'], string> = { month: 'per month', batch: 'per batch', piece: 'per piece', pct: '% of price' };

export default function SettingsScreen() {
  const { user } = useAuth();
  const { book, saveSettings } = useBook();
  const { theme, setTheme, businesses, activeId, switchTo, deleteBusiness } = useAccount();
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const s = book.settings;
  const cur = s.currency;
  const t = useTheme();

  const numSetting = (key: keyof Settings, label: string, extra: { prefix?: string; suffix?: string; hint?: string } = {}) => (
    <NumField key={key} label={label} initial={Number(s[key]) || 0} onSave={(v) => saveSettings({ [key]: v })} {...extra} />
  );
  const setCost = (id: string, patch: Partial<BusinessCost>) =>
    saveSettings({ costs: s.costs.map((c) => (c.id === id ? { ...c, ...patch } : c)) });

  return (
    <Screen>
      <T kind="title">Settings</T>

      <Card style={{ gap: Spacing.md }}>
        <T kind="h2">Your businesses</T>
        <T kind="small" muted>Each business has its own costs, ingredients and recipes. The settings below are for the one that is open.</T>
        {businesses.map((b) => {
          const on = b.id === activeId;
          const asking = confirmDel === b.id;
          return (
            <View key={b.id} style={{ gap: Spacing.sm }}>
              <Row style={{ gap: Spacing.md }}>
                <Initial name={b.name} on={on} />
                <View style={{ flex: 1 }}>
                  <T kind="label">{b.name}</T>
                  <T kind="small" muted>{on ? 'Open now' : b.onboarded ? '' : 'Setup not finished'}</T>
                </View>
                {!on ? <Button small kind="secondary" title="Open" onPress={() => switchTo(b.id)} /> : null}
                {businesses.length > 1 ? (
                  <Button small kind="secondary" title="Delete" onPress={() => setConfirmDel(asking ? null : b.id)} />
                ) : null}
              </Row>
              {asking ? (
                <View style={{ gap: Spacing.sm, padding: Spacing.md, borderRadius: Radius.md, backgroundColor: t.badBg }}>
                  <T kind="small">Delete {b.name} with all its ingredients, recipes and combos? This can’t be undone.</T>
                  <Row style={{ gap: Spacing.sm }}>
                    <Button small title="Delete it" onPress={() => { setConfirmDel(null); deleteBusiness(b.id).catch((e) => console.warn('[margo] delete failed', e)); }} />
                    <Button small kind="secondary" title="Keep it" onPress={() => setConfirmDel(null)} />
                  </Row>
                </View>
              ) : null}
            </View>
          );
        })}
        <Button kind="secondary" title="+ Add a business" onPress={() => router.push('/business-new')} />
      </Card>

      <Card style={{ gap: Spacing.md }}>
        <T kind="h2">Appearance</T>
        <View style={{ flexDirection: 'row', gap: Spacing.sm, backgroundColor: t.field, borderRadius: Radius.md, padding: 4 }}>
          {THEMES.map(([key, label]) => {
            const on = theme === key;
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => setTheme(key)}
                style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: Radius.sm, backgroundColor: on ? t.ink : 'transparent' }}>
                <T style={{ fontFamily: Fonts.bodyBlack, color: on ? t.card : t.ink }}>{label}</T>
              </Pressable>
            );
          })}
        </View>
        <T kind="small" muted>Light is the default. Auto follows your phone’s dark mode setting.</T>
      </Card>

      <Card style={{ gap: Spacing.md }}>
        <T kind="h2">Pricing</T>
        {numSetting('targetMargin', 'Target profit margin', { suffix: '%' })}
        {numSetting('roundTo', 'Round prices up to the nearest', { prefix: cur })}
      </Card>

      <Card style={{ gap: Spacing.md }}>
        <T kind="h2">Gas and labor</T>
        <Row style={{ gap: Spacing.md }}>
          <View style={{ flex: 1 }}>{numSetting('lpgPrice', 'LPG tank price', { prefix: cur })}</View>
          <View style={{ flex: 1 }}>{numSetting('lpgHours', 'Hours it lasts')}</View>
        </Row>
        <Row style={{ gap: Spacing.md }}>
          <View style={{ flex: 1 }}>{numSetting('wageDay', 'Daily wage', { prefix: cur })}</View>
          <View style={{ flex: 1 }}>{numSetting('wageHours', 'Hours a day')}</View>
        </Row>
      </Card>

      <Card style={{ gap: Spacing.md }}>
        <T kind="h2">Business costs</T>
        <T kind="small" muted>Rent, bills and fees. Margo adds a fair share of these to every price.</T>
        {s.costs.map((c) => (
          <View key={c.id} style={{ gap: Spacing.xs }}>
            <Toggle label={`${c.name} (${COST_TYPES[c.type]})`} value={c.on !== false} onValueChange={(on) => setCost(c.id, { on })} />
            <NumField label="Amount" initial={c.amount} prefix={c.type === 'pct' ? undefined : cur} suffix={c.type === 'pct' ? '%' : undefined} onSave={(amount) => setCost(c.id, { amount })} />
          </View>
        ))}
        <Button small kind="secondary" title="+ Add a monthly cost" onPress={() => saveSettings({ costs: [...s.costs, { id: newId(), name: 'New cost', amount: 0, type: 'month', on: true }] })} />
        {numSetting('monthlyUnits', 'Pieces you sell a month', { hint: 'Monthly costs are spread over these.' })}
        {numSetting('openDays', 'Days you sell in a month')}
      </Card>

      <Card style={{ gap: Spacing.md }}>
        <T kind="h2">Account</T>
        <T muted>{user?.email ?? 'Signed in'}</T>
        <Button kind="secondary" title="Sign out" onPress={signOut} />
      </Card>
    </Screen>
  );
}

function NumField({ label, initial, onSave, ...rest }: { label: string; initial: number; onSave: (v: number) => void; prefix?: string; suffix?: string; hint?: string }) {
  const [v, setV] = useState(String(initial));
  return (
    <Field
      label={label}
      keyboardType="decimal-pad"
      value={v}
      onChangeText={setV}
      onBlur={() => { if (num(v) !== initial) onSave(num(v)); }}
      {...rest}
    />
  );
}
