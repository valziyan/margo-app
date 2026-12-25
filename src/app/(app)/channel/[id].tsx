import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useUndo } from '@/components/undo';
import { Button, Field, NumField, Screen, T } from '@/components/ui';
import type { SalesChannel } from '@/core/types';
import { newId, useBook } from '@/data/book';
import { useAutosave } from '@/hooks/use-autosave';

export default function ChannelForm() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { book, saveSettings } = useBook();
  const undo = useUndo();
  const channels = book.settings.channels;
  const existing = channels.find((c) => c.id === id);
  const [start] = useState<SalesChannel>(() => existing ?? { id: newId(), name: '', fee: 0 });
  const [d, setD] = useState(start);
  const [tried, setTried] = useState(false);

  const next = { ...d, name: d.name.trim() };

  // Changes to an existing one save as they are typed. A new one is added only with the button.
  const changed = !!existing && !!d.name.trim() && d !== start;
  const stopSaving = useAutosave(changed ? d : undefined, () => saveSettings({ channels: channels.map((c) => (c.id === id ? next : c)) }));

  const done = () => {
    setTried(true);
    if (!d.name.trim()) return;
    if (!existing) saveSettings({ channels: [...channels, next] });
    router.back();
  };

  return (
    <Screen>
      <T kind="h2">{existing ? 'Edit place' : 'Add a place'}</T>
      <Field label="Name" maxLength={60} value={d.name} onChangeText={(name) => setD({ ...d, name })} placeholder="e.g. Food delivery app" error={tried && !d.name.trim() ? 'Give it a name.' : null} />
      <NumField label="Fee" hint="The part of each sale they keep. Leave it empty if there is no fee." suffix="%" max={60} value={d.fee} onChange={(fee) => setD({ ...d, fee })} />
      <Button title={existing ? 'Done' : 'Add'} onPress={done} />
      {existing && channels.length > 1 ? (
        <Button
          kind="danger"
          title="Delete"
          onPress={() => {
            stopSaving();
            saveSettings({ channels: channels.filter((c) => c.id !== id) });
            undo.show(`${existing.name} deleted`, () => saveSettings({ channels }));
            router.back();
          }}
        />
      ) : null}
    </Screen>
  );
}
