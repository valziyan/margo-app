import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { BackBar, Button, Card, Screen, T, Toggle } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAccount } from '@/data/account';
import { useIsGuest } from '@/data/auth';
import { useTheme } from '@/hooks/use-theme';

export default function DeleteAccount() {
  const t = useTheme();
  const { businesses, deleteAccount } = useAccount();
  const guest = useIsGuest();
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);

  const go = async () => {
    setBusy(true);
    await deleteAccount();
    setBusy(false);
  };

  return (
    <Screen>
      <BackBar to="Settings" title={guest ? 'Delete everything' : 'Delete account'} onPress={() => router.back()} />
      <Card style={{ gap: Spacing.md }}>
        <T>
          This deletes {guest ? '' : 'your sign-in and '}everything in {businesses.length === 1 ? businesses[0].name : `all ${businesses.length} businesses`}: ingredients, recipes, combos and settings.
        </T>
        <T>It can’t be undone. You need to be online{guest ? '.' : ', and we’ll ask you to sign in once more to make sure it’s you.'}</T>
        <Toggle label="I understand that everything will be deleted" value={sure} onValueChange={setSure} />
        <Button kind="danger" title={guest ? 'Delete my data' : 'Delete my account'} disabled={!sure || busy} onPress={go} />
        {busy ? <ActivityIndicator color={t.accent} /> : null}
      </Card>
    </Screen>
  );
}
