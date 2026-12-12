// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { HowTo } from '../../src/screens/HowTo';
import { schemeConfig } from '../../src/sim/config';
import { hasEmoji } from './fixtures/hub';

function setup() {
  const onBack = vi.fn();
  const utils = render(<HowTo onBack={onBack} />);
  return { onBack, ...utils };
}

describe('HowTo', () => {
  it('has the How to Play heading', () => {
    setup();
    expect(screen.getByRole('heading', { level: 1, name: /how to play/i })).toBeInTheDocument();
  });

  it('explains that each year a batch of applications runs through the scheme', () => {
    const { container } = setup();
    const text = container.textContent ?? '';
    expect(text).toContain(`${schemeConfig.proposals.basePerYear} applications`);
    expect(text).toMatch(/actually (get|gets) funded/i);
  });

  it('has four numbered steps', () => {
    const { container } = setup();
    const text = container.textContent ?? '';
    for (const re of [/build your scheme/i, /press next/i, /keep public trust up/i, /collect ideas/i]) {
      expect(text).toMatch(re);
    }
    const list = screen.queryByRole('list', { name: /steps/i }) ?? screen.queryAllByRole('list').find((l) => l.tagName === 'OL');
    if (list) expect(screen.getAllByRole('listitem').length).toBeGreaterThanOrEqual(4);
    for (const n of ['1', '2', '3', '4']) expect(text).toContain(n);
  });

  it('states the win, lose, money and limbo rules', () => {
    const { container } = setup();
    const text = container.textContent ?? '';
    expect(text).toMatch(/how you win/i);
    expect(text).toMatch(/ten years/i);
    expect(text).toMatch(/how you lose/i);
    expect(text).toMatch(/trust hits zero|trust reaches zero|trust hits 0/i);
    expect(text).toMatch(/money/i);
    expect(text).toMatch(/\$13k a year/i);
    expect(text).toMatch(/limbo/i);
    expect(text).toMatch(/try again next year/i);
  });

  it('mentions 14 ideas and no trustworthiness stat', () => {
    const { container } = setup();
    expect(container.textContent).toMatch(/14/);
    expect(container.textContent).not.toMatch(/trustworth/i);
  });

  it('Back to hub calls onBack', async () => {
    const { onBack } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Back to hub' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('Got it calls onBack', async () => {
    const { onBack } = setup();
    await userEvent.click(screen.getByRole('button', { name: /got it/i }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('accessibility smoke: buttons named, no emoji', () => {
    const { container } = setup();
    for (const el of screen.getAllByRole('button')) expect(el).toHaveAccessibleName();
    expect(hasEmoji(container.textContent ?? '')).toBe(false);
  });
});
