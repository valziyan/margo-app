import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Button, Screen, T } from '@/components/ui';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useAccount } from '@/data/account';
import { useTheme } from '@/hooks/use-theme';

/** Switch between businesses, or add one. */
export default function Businesses() {
  const t = useTheme();
  const { businesses, activeId, switchTo } = useAccount();
  return (
    <Screen>
      <T kind="h2">Your businesses</T>
      <T kind="small" muted>Each one keeps its own costs, ingredients and recipes.</T>
      <View style={{ gap: Spacing.sm }}>
        {businesses.map((b) => {
          const on = b.id === activeId;
          return (
            <Pressable
              key={b.id}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => {
                if (!on) switchTo(b.id);
                router.back();
              }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.md, borderWidth: 2, borderColor: on ? t.link : 'transparent', backgroundColor: on ? t.noneBg : t.field }}>
              <Initial name={b.name} on={on} />
              <View style={{ flex: 1 }}>
                <T kind="label">{b.name}</T>
                {!b.onboarded ? <T kind="small" muted>Setup not finished</T> : null}
              </View>
              {on ? <T style={{ color: t.link, fontFamily: Fonts.bodyBlack }}>✓</T> : null}
            </Pressable>
          );
        })}
      </View>
      <Button kind="secondary" title="+ Add a business" onPress={() => router.replace('/business-new')} />
      <T kind="small" muted>For example, keep your home baking separate from a stall you run with a partner.</T>
    </Screen>
  );
}

export function Initial({ name, on }: { name: string; on?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.accent : t.navy }}>
      <T style={{ fontFamily: Fonts.headingBold, color: on ? t.onAccent : t.onNavy }}>{name.slice(0, 1).toUpperCase()}</T>
    </View>
  );
}
