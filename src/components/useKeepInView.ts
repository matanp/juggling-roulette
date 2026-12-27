import { useEffect, useRef } from 'react';

/** Scrolls the element into view, if it isn't already, whenever `key` changes. */
export function useKeepInView<T extends HTMLElement>(key: string | undefined) {
  const ref = useRef<T>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest' });
  }, [key]);
  return ref;
}
