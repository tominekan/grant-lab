// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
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

  it('says how many people apply each year, and what the player decides', () => {
    const { container } = setup();
    const text = container.textContent ?? '';
    expect(text).toContain(`${schemeConfig.proposals.basePerYear} people apply`);
    expect(text).toMatch(/how the winners are picked/i);
  });

  it('has three numbered steps, in the order a year runs', () => {
    setup();
    const steps = within(screen.getByRole('list', { name: 'Each year' })).getAllByRole('heading');
    expect(steps.map((h) => h.textContent)).toEqual(['Build your scheme', 'See what it funded', 'Respond to the news']);
  });

  it('states the win, lose and money rules', () => {
    const { container } = setup();
    const text = container.textContent ?? '';
    expect(text).toMatch(/winning/i);
    expect(text).toMatch(/ten years/i);
    expect(text).toMatch(/losing/i);
    expect(text).toMatch(/trust reaches zero/i);
    expect(text).toMatch(/money/i);
    expect(text).toMatch(/\$14k a year/i);
  });

  it('explains the two outputs, the kinds of line, and promises', () => {
    const { container } = setup();
    for (const term of ['Passed', 'Turned down', 'Best', 'Lottery', 'Everyone', 'Few, Some or Many'])
      expect(screen.getByText(`${term}:`)).toBeInTheDocument();
    expect(container.textContent).toMatch(/keep that change for two years/);
    expect(schemeConfig.story.promises.years).toBe(2);
  });

  it('never mentions a trustworthiness stat', () => {
    const { container } = setup();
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
