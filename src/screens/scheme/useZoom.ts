import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 2;
/** The buttons stop at multiples of this. */
const STEP = 0.25;
const GLIDE_MS = 180;
/** A mouse wheel reports far bigger steps than a trackpad pinch; cap them so it doesn't jump. */
const MAX_WHEEL = 25;

const clamp = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

/** A point that must stay put on screen: where it is in the window, and on the unzoomed board. */
interface Anchor {
  x: number;
  y: number;
  boardX: number;
  boardY: number;
}

/**
 * Zoom for the board. `content` is scaled from its top left corner inside `scroller`, which scrolls to keep
 * the point under the pointer (or the middle of the view, for the buttons) where it was.
 */
export function useZoom(content: RefObject<HTMLElement | null>) {
  const scroller = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  /** The zoom on screen, and the one asked for, which can be a few events ahead of it. */
  const shown = useRef(1);
  const wanted = useRef(1);
  /** Where the buttons are gliding to, so quick clicks add up. */
  const goal = useRef(1);
  const anchor = useRef<Anchor | null>(null);
  const glide = useRef(0);

  const zoomTo = useCallback(
    (z: number, x: number, y: number) => {
      const box = content.current!.getBoundingClientRect();
      anchor.current = { x, y, boardX: (x - box.left) / shown.current, boardY: (y - box.top) / shown.current };
      wanted.current = clamp(z);
      setZoom(wanted.current);
    },
    [content],
  );

  useLayoutEffect(() => {
    shown.current = zoom;
    const a = anchor.current;
    if (!a) return;
    anchor.current = null;
    const box = content.current!.getBoundingClientRect();
    scroller.current!.scrollLeft += box.left + a.boardX * zoom - a.x;
    scroller.current!.scrollTop += box.top + a.boardY * zoom - a.y;
  }, [zoom, content]);

  // Trackpad pinches arrive as wheel events with ctrlKey set, except in Safari, which has its own gesture events.
  useEffect(() => {
    const el = scroller.current!;
    let startZoom = 1;
    const take = (z: number, x: number, y: number) => {
      cancelAnimationFrame(glide.current);
      zoomTo(z, x, y);
      goal.current = wanted.current;
    };
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const delta = Math.max(-MAX_WHEEL, Math.min(MAX_WHEEL, e.deltaY));
      take(wanted.current * Math.exp(-delta / 100), e.clientX, e.clientY);
    };
    const gesture = (e: Event) => {
      e.preventDefault();
      const { scale, clientX, clientY } = e as Event & { scale: number; clientX: number; clientY: number };
      if (e.type === 'gesturestart') startZoom = wanted.current;
      else take(startZoom * scale, clientX, clientY);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('gesturestart', gesture);
    el.addEventListener('gesturechange', gesture);
    return () => {
      cancelAnimationFrame(glide.current);
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('gesturestart', gesture);
      el.removeEventListener('gesturechange', gesture);
    };
  }, [zoomTo]);

  const glideTo = (z: number) => {
    cancelAnimationFrame(glide.current);
    const to = (goal.current = clamp(z));
    const view = scroller.current!.getBoundingClientRect();
    const go = (at: number) => zoomTo(at, view.left + view.width / 2, view.top + view.height / 2);
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return go(to);
    const from = wanted.current;
    let start: number | null = null;
    const frame = (now: number) => {
      start ??= now;
      const t = Math.min(1, (now - start) / GLIDE_MS);
      go(from + (to - from) * (1 - (1 - t) ** 3));
      if (t < 1) glide.current = requestAnimationFrame(frame);
    };
    glide.current = requestAnimationFrame(frame);
  };

  return {
    scroller,
    zoom,
    shown,
    zoomIn: () => glideTo((Math.floor(goal.current / STEP + 0.01) + 1) * STEP),
    zoomOut: () => glideTo((Math.ceil(goal.current / STEP - 0.01) - 1) * STEP),
    reset: () => glideTo(1),
  };
}
