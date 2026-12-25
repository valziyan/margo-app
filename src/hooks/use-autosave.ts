import { useEffect, useRef } from 'react';

/**
 * Saves a draft shortly after each edit, and right away when the screen closes, so going back while
 * typing never loses work. Pass undefined while there is nothing to save. Returns a function that
 * drops any waiting save, for use when the item is deleted.
 * With `onlyOnClose` it saves once, when the screen closes.
 */
export function useAutosave<V>(draft: V | undefined, save: (v: V) => void, onlyOnClose = false) {
  const waiting = useRef<V | undefined>(undefined);
  const saveRef = useRef(save);
  const stopped = useRef(false);

  useEffect(() => {
    saveRef.current = save;
  });

  useEffect(() => {
    if (draft === undefined && !onlyOnClose) return;
    waiting.current = draft;
    if (onlyOnClose || draft === undefined) return;
    const timer = setTimeout(() => {
      if (waiting.current === undefined || stopped.current) return;
      waiting.current = undefined;
      saveRef.current(draft);
    }, 500);
    return () => clearTimeout(timer);
  }, [draft, onlyOnClose]);

  useEffect(
    () => () => {
      if (waiting.current !== undefined && !stopped.current) saveRef.current(waiting.current);
      waiting.current = undefined;
    },
    [],
  );

  return () => {
    stopped.current = true;
  };
}
