import { router } from 'expo-router';
import { useState } from 'react';

import { Button, Field, Screen, T, Toggle } from '@/components/ui';
import { useAccount } from '@/data/account';
import { useBook } from '@/data/book';

/** Add a business. It opens at the welcome questions so its costs can be set up. */
export default function NewBusiness() {
  const { addBusiness, activeId, businesses } = useAccount();
  const { book } = useBook();
  const [name, setName] = useState('');
  const [copy, setCopy] = useState(false);
  const current = businesses.find((b) => b.id === activeId)?.name ?? 'this business';

  const create = () => {
    addBusiness(name, { copyIngredients: copy ? book.ingredients : undefined, base: book.settings });
    router.dismissAll();
  };

  return (
    <Screen>
      <T kind="h2">Add a business</T>
      <T kind="small" muted>Each business has its own costs, ingredients and recipes. We’ll ask the setup questions for the new one.</T>
      <Field label="Business name" maxLength={60} placeholder="e.g. Weekend bakery, Personal" value={name} onChangeText={setName} autoFocus />
      <Toggle label={`Copy my ingredient list from ${current}`} value={copy} onValueChange={setCopy} />
      <T kind="small" muted>Ingredients keep the same prices. Recipes and costs are not copied.</T>
      <Button title="Continue" onPress={create} />
    </Screen>
  );
}
