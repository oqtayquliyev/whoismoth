'use client';
// Closes the account menu (a <details>) when you click or tap anywhere else, press Escape,
// follow a link inside it, or navigate. Keeps the server-rendered header simple.
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

export function MenuCloser() {
  const path = usePathname();
  useEffect(() => {
    const open = () => Array.from(document.querySelectorAll<HTMLDetailsElement>('details.menu[open]'));
    const closeAll = () => open().forEach((d) => d.removeAttribute('open'));
    const onPointer = (e: Event) => {
      const t = e.target as Node;
      for (const d of open()) {
        if (!d.contains(t)) d.removeAttribute('open');
        else if ((t as HTMLElement).closest?.('.menu-panel a, .menu-panel button')) setTimeout(() => d.removeAttribute('open'), 0);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      for (const d of open()) {
        d.removeAttribute('open');
        d.querySelector('summary')?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('click', onPointer);
    document.addEventListener('keydown', onKey);
    closeAll();
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('click', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [path]);
  return null;
}
