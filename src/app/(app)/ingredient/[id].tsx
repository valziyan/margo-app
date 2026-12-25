import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { blankIngredient, IngredientForm } from '@/components/ingredient-form';
import { Button, Screen, T } from '@/components/ui';
import { usedIn } from '@/core/costing';
import { useBook } from '@/data/book';

export default function IngredientSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { book, remove } = useBook();
  const existing = book.ingredients.find((i) => i.id === id);
  const [start] = useState(() => existing ?? blankIngredient());

  const del = () => {
    if (!existing) return;
    const used = usedIn(book, existing.id);
    Alert.alert(
      `Delete ${existing.name}?`,
      used.length
        ? `${used.join(', ')} ${used.length === 1 ? 'uses' : 'use'} it. The cost will be incomplete until you replace it.`
        : 'No recipe uses it. This can’t be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => { remove('ingredients', existing.id); router.back(); } },
      ],
    );
  };

  return (
    <Screen>
      <T kind="h2">{existing ? 'Edit item' : 'New item'}</T>
      <IngredientForm start={start} isNew={!existing} onSaved={() => router.back()} />
      {existing ? <Button kind="danger" title="Delete" onPress={del} /> : null}
    </Screen>
  );
}
