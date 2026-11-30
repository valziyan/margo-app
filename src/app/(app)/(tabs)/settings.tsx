import { useState } from 'react';
import { View } from 'react-native';

import { Button, Card, Field, Row, Screen, T, Toggle } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { num } from '@/core/costing';
import type { BusinessCost, Settings } from '@/core/types';
import { useAuth } from '@/data/auth';
import { newId, useBook } from '@/data/book';
import { signOut } from '@/lib/firebase';

const COST_TYPES: Record<BusinessCost['type'], string> = { month: 'per month', batch: 'per batch', piece: 'per piece', pct: '% of price' };

export default function SettingsScreen() {
  const { user } = useAuth();
  const { book, saveSettings } = useBook();
  const s = book.settings;
  const cur = s.currency;

  const numSetting = (key: keyof Settings, label: string, extra: { prefix?: string; suffix?: string; hint?: string } = {}) => (
    <NumField key={key} label={label} initial={Number(s[key]) || 0} onSave={(v) => saveSettings({ [key]: v })} {...extra} />
  );
  const setCost = (id: string, patch: Partial<BusinessCost>) =>
    saveSettings({ costs: s.costs.map((c) => (c.id === id ? { ...c, ...patch } : c)) });

  return (
    <Screen>
      <T kind="title">Settings</T>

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
