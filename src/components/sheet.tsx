import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Row, T } from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** A panel over the current screen, for picking or editing one thing without leaving the page. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior="padding"
        style={{ flex: 1, backgroundColor: t.page, paddingTop: Platform.OS === 'ios' ? Spacing.md : insets.top + Spacing.sm }}>
        <Row style={{ justifyContent: 'space-between', paddingHorizontal: Spacing.lg }}>
          <T kind="h2" style={{ flex: 1 }} accessibilityRole="header">{title}</T>
          <Button small kind="plain" title="Close" onPress={onClose} />
        </Row>
        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.xxl }}>
          <View style={{ width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.lg, gap: Spacing.lg }}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
