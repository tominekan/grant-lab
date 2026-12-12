// @vitest-environment jsdom
/** Zooming the board: the − / 100% / + buttons, and trackpad pinches (wheel events with ctrlKey). */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SchemeEditor } from '../../../src/screens/scheme/SchemeEditor';
import { MAX_ZOOM, MIN_ZOOM } from '../../../src/screens/scheme/useZoom';
import { BUDGET, defaultScheme, schemeWorld } from '../fixtures/scheme';

const setup = () =>
  render(<SchemeEditor scheme={defaultScheme()} world={schemeWorld()} budget={BUDGET} onSave={vi.fn()} onBack={vi.fn()} />);
const button = (name: string) => screen.getByRole('button', { name });
const board = () => document.querySelector<HTMLElement>('.se-board')!;
const scale = () => Number(/scale\((.+)\)/.exec(document.querySelector<HTMLElement>('.se-board__inner')!.style.transform)![1]);
const reads = (percent: number) => waitFor(() => expect(button(`Zoom ${percent}%, reset to 100%`)).toBeInTheDocument());
const pinch = (deltaY: number) => fireEvent.wheel(board(), { deltaY, ctrlKey: true });

describe('zoom buttons', () => {
  it('glide in steps of 25%, and the number goes back to 100%', async () => {
    setup();
    await reads(100);
    await userEvent.click(button('Zoom in'));
    await reads(125);
    await userEvent.click(button('Zoom in'));
    await reads(150);
    await userEvent.click(button('Zoom 150%, reset to 100%'));
    await reads(100);
    await userEvent.click(button('Zoom out'));
    await reads(75);
  });

  it('add up when clicked quickly', async () => {
    setup();
    for (let i = 0; i < 3; i++) fireEvent.click(button('Zoom in'));
    await reads(175);
  });

  it('stop at the limits', async () => {
    setup();
    await userEvent.click(button('Zoom out'));
    await reads(75);
    await userEvent.click(button('Zoom out'));
    await reads(MIN_ZOOM * 100);
    await waitFor(() => expect(button('Zoom out')).toBeDisabled());
    for (let i = 0; i < 20; i++) pinch(-25);
    await reads(MAX_ZOOM * 100);
    expect(button('Zoom in')).toBeDisabled();
  });

  it('jump straight there for people who prefer reduced motion', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    setup();
    fireEvent.click(button('Zoom in'));
    expect(scale()).toBe(1.25);
    vi.unstubAllGlobals();
  });
});

describe('pinching', () => {
  it('zooms smoothly both ways and keeps the page itself from zooming', () => {
    setup();
    expect(pinch(-5)).toBe(false); // default prevented
    expect(scale()).toBeCloseTo(Math.exp(0.05));
    pinch(5);
    expect(scale()).toBeCloseTo(1);
  });

  it('caps a mouse wheel notch, which reports far more than a pinch', () => {
    setup();
    pinch(-120);
    expect(scale()).toBeCloseTo(Math.exp(0.25));
  });

  it('leaves ordinary scrolling alone', () => {
    setup();
    expect(fireEvent.wheel(board(), { deltaY: 40 })).toBe(true);
    expect(scale()).toBe(1);
  });
});
