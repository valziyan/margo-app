import { router } from 'expo-router';

import { BackBar, Button, Card, LinkRow, Screen, T } from '@/components/ui';
import { useBook } from '@/data/book';

/** Places the person sells, and the cut each one takes. */
export default function Channels() {
  const { book } = useBook();
  return (
    <Screen>
      <BackBar to="Back" title="Where you sell" onPress={() => router.back()} />
      <T muted>Delivery apps and markets keep part of each sale. Margo suggests a price for each place, so you earn the same everywhere.</T>
      <Card>
        {book.settings.channels.map((c) => (
          <LinkRow key={c.id} title={c.name} note={c.fee ? `Takes ${c.fee}% of the price` : 'No fee'} onPress={() => router.push({ pathname: '/channel/[id]', params: { id: c.id } })} />
        ))}
        <Button kind="secondary" title="+ Add a place" onPress={() => router.push({ pathname: '/channel/[id]', params: { id: 'new' } })} />
      </Card>
    </Screen>
  );
}
