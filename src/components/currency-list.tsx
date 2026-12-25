import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Field, T } from '@/components/ui';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { searchCurrencies } from '@/core/currency';
import { useTheme } from '@/hooks/use-theme';

/** Searchable list of every currency. */
export function CurrencyList({ value, onPick }: { value: string; onPick: (code: string) => void }) {
  const t = useTheme();
  const [q, setQ] = useState('');
  const found = searchCurrencies(q);
  return (
    <View style={{ gap: Spacing.md }}>
      <Field label="Search" placeholder="e.g. dirham or AED" value={q} onChangeText={setQ} autoCorrect={false} />
      {!found.length ? <T muted>No currency matches “{q}”.</T> : null}
      <View style={{ gap: Spacing.xs }}>
        {found.map((c) => {
          const on = c.code === value;
          return (
            <Pressable
              key={c.code}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={c.name}
              onPress={() => onPick(c.code)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 48, paddingHorizontal: Spacing.md, borderRadius: Radius.sm, backgroundColor: on ? t.noneBg : t.card }}>
              <T style={{ width: 52, fontFamily: Fonts.bodyBlack }}>{c.symbol}</T>
              <T style={{ flex: 1 }}>{c.name}</T>
              <T kind="small" muted>{c.code}</T>
              {on ? <T style={{ color: t.link, fontFamily: Fonts.bodyBlack }}>✓</T> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
