import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface Undo {
  show: (message: string, undo: () => void) => void;
  clear: () => void;
}
const UndoContext = createContext<Undo>({ show: () => {}, clear: () => {} });

/** Shows "done, Undo?" at the bottom of the screen after a one-tap change. */
export function UndoProvider({ children }: { children: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [note, setNote] = useState<{ message: string; undo: () => void } | null>(null);

  const value = useMemo<Undo>(() => ({ show: (message, undo) => setNote({ message, undo }), clear: () => setNote(null) }), []);

  useEffect(() => {
    if (!note) return;
    AccessibilityInfo.announceForAccessibility(`${note.message}. Undo is available.`);
    const timer = setTimeout(() => setNote(null), 8000);
    return () => clearTimeout(timer);
  }, [note]);

  return (
    <UndoContext value={value}>
      {children}
      {note ? (
        <View style={{ position: 'absolute', left: Spacing.lg, right: Spacing.lg, bottom: insets.bottom + 72, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingLeft: Spacing.lg, paddingRight: Spacing.xs, paddingVertical: Spacing.xs, borderRadius: Radius.md, borderWidth: 1, borderColor: t.edge, backgroundColor: t.navy }}>
          <T style={{ flex: 1, color: t.onNavy }}>{note.message}</T>
          <Button small title="Undo" onPress={() => { note.undo(); setNote(null); }} />
        </View>
      ) : null}
    </UndoContext>
  );
}

export const useUndo = () => use(UndoContext);
