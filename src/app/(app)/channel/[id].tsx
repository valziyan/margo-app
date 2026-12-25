import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useUndo } from '@/components/undo';
import { Button, Field, NumField, Screen, T } from '@/components/ui';
import type { SalesChannel } from '@/core/types';
import { newId, useBook } from '@/data/book';

export default function ChannelForm() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { book, saveSettings } = useBook();
  const undo = useUndo();
  const channels = book.settings.channels;
  const existing = channels.find((c) => c.id === id);
  const [d, setD] = useState<SalesChannel>(() => existing ?? { id: newId(), name: '', fee: 0 });
  const [tried, setTried] = useState(false);

  const save = () => {
    setTried(true);
    if (!d.name.trim()) return;
    const next = { ...d, name: d.name.trim() };
    saveSettings({ channels: existing ? channels.map((c) => (c.id === id ? next : c)) : [...channels, next] });
    router.back();
  };

  return (
    <Screen>
      <T kind="h2">{existing ? 'Edit place' : 'Add a place'}</T>
      <Field label="Name" maxLength={60} value={d.name} onChangeText={(name) => setD({ ...d, name })} placeholder="e.g. Food delivery app" error={tried && !d.name.trim() ? 'Give it a name.' : null} />
      <NumField label="Fee" hint="The part of each sale they keep. Leave it empty if there is no fee." suffix="%" max={60} value={d.fee} onChange={(fee) => setD({ ...d, fee })} />
      <Button title="Save" onPress={save} />
      {existing && channels.length > 1 ? (
        <Button
          kind="danger"
          title="Delete"
          onPress={() => {
            saveSettings({ channels: channels.filter((c) => c.id !== id) });
            undo.show(`${existing.name} deleted`, () => saveSettings({ channels }));
            router.back();
          }}
        />
      ) : null}
    </Screen>
  );
}
