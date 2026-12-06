import { useCallback, useState } from 'react';

/**
 * The width of an element in rem, kept up to date as it changes. Give `ref` to
 * the element. The width is null until the element is on the page, and known
 * before its first paint, so a layout that depends on it never shows without it.
 */
export function useWidthInRem<T extends HTMLElement>(): [ref: (element: T | null) => (() => void) | undefined, width: number | null] {
  const [width, setWidth] = useState<number | null>(null);
  const ref = useCallback((element: T | null) => {
    if (!element) return undefined;
    const measure = (): void => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      setWidth(element.clientWidth / rem);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}
