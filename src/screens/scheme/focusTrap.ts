import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react';

/** Keep Tab / Shift+Tab inside a modal container. */
export function trapTab(e: ReactKeyboardEvent, container: HTMLElement | null) {
  if (e.key !== 'Tab' || !container) return;
  const items = [...container.querySelectorAll<HTMLElement>('button:not(:disabled)')];
  if (items.length === 0) return;
  const first = items[0]!;
  const last = items[items.length - 1]!;
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

/**
 * Non-modal panel focus: move focus into the panel when it opens and give it back to
 * whatever opened it when it closes (unless the user already moved focus somewhere real).
 */
export function usePanelFocus<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    ref.current?.focus({ preventScroll: false });
    return () => {
      const active = document.activeElement;
      if (active && active !== document.body) return;
      if (trigger && trigger.isConnected) trigger.focus();
      else document.querySelector<HTMLElement>('.se-board')?.focus();
    };
  }, []);
  return ref;
}
