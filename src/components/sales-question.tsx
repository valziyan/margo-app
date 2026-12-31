/** Asks how much the seller sells, and lets a new seller say they don't know yet. */
import { useState } from 'react';
import { View } from 'react-native';

import { Choices, NumField, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { perDay } from '@/core/costing';
import type { Settings } from '@/core/types';
import { qty } from '@/lib/format';

export type Sales = Pick<Settings, 'monthlyUnits' | 'openDays' | 'salesKnown'>;

const ANSWERS = [{ key: 'yes', label: 'I have a rough idea' }, { key: 'no', label: 'I don’t know yet' }] as const;
type Answer = (typeof ANSWERS)[number]['key'] | '';

export function SalesQuestion({ value, known, onChange }: { value: Sales; /** For people who answered before this was asked. */ known?: boolean; onChange: (patch: Partial<Sales>) => void }) {
  const saved = value.salesKnown ?? (known || undefined);
  const [answer, setAnswer] = useState<Answer>(saved == null ? '' : saved ? 'yes' : 'no');
  return (
    <View style={{ gap: Spacing.sm }}>
      <T kind="label">About how many do you sell in a day, all products together?</T>
      <Choices<Answer>
        label="About how many do you sell in a day?"
        options={[...ANSWERS]}
        value={answer}
        onChange={(a) => {
          setAnswer(a);
          // A rough idea counts once there is a number.
          if (a === 'no') onChange({ salesKnown: false });
        }}
      />
      {answer === 'yes' ? (
        <NumField
          label="How many you sell in a day"
          hint={saved ? `About ${qty(value.monthlyUnits)} a month. Monthly bills are shared across these.` : 'A guess is fine. Monthly bills are shared across these.'}
          required={saved}
          max={1_000_000}
          value={saved ? perDay(value) : 0}
          onChange={(n) => { if (n > 0) onChange({ salesKnown: true, monthlyUnits: n * value.openDays }); }}
        />
      ) : answer === 'no' ? (
        <T kind="small" muted>That’s fine. Margo leaves monthly bills out of each cost, and Home shows how many to sell each day to cover them.</T>
      ) : null}
    </View>
  );
}
