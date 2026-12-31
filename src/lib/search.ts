/** Items whose name has the typed words in it, from A to Z. Items with no name come last. */
export function search<X extends { name: string }>(items: X[], typed: string): X[] {
  const q = typed.trim().toLowerCase();
  return items
    .filter((i) => i.name.toLowerCase().includes(q))
    .sort((a, b) => Number(!a.name) - Number(!b.name) || a.name.localeCompare(b.name));
}
