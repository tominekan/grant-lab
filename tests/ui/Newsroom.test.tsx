// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Newsroom } from '../../src/screens/Newsroom';
import type { NewsItem } from '../../src/game/views';
import { hasEmoji, newsItems } from './fixtures/hub';

function setup(items: NewsItem[] = newsItems()) {
  const onBack = vi.fn();
  const utils = render(<Newsroom items={items} onBack={onBack} />);
  return { onBack, ...utils };
}

describe('Newsroom', () => {
  it('has a Newsroom heading', () => {
    setup();
    expect(screen.getByRole('heading', { level: 1, name: /newsroom/i })).toBeInTheDocument();
  });

  it('lists every headline, newest year first', () => {
    const { container } = setup();
    const text = container.textContent ?? '';
    const i3 = text.indexOf('Elite schools take most grants');
    const i2 = text.indexOf('First results published on time');
    const i1 = text.indexOf('New foundation opens its doors');
    expect(i3).toBeGreaterThan(-1);
    expect(i2).toBeGreaterThan(i3);
    expect(i1).toBeGreaterThan(i2);
  });

  it('shows each item with its year', () => {
    setup();
    for (const y of [1, 2, 3]) expect(screen.getAllByText(new RegExp(`year ${y}\\b`, 'i')).length).toBeGreaterThanOrEqual(1);
  });

  it('shows an empty-state message when there are no items', () => {
    setup([]);
    expect(screen.getByText(/no (news|headlines|stories)|nothing (yet|to report)|quiet|hasn.t (run|written|reported)/i)).toBeInTheDocument();
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });

  it('Back to hub calls onBack', async () => {
    const { onBack } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Back to hub' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('Back works in the empty state', async () => {
    const { onBack } = setup([]);
    await userEvent.click(screen.getByRole('button', { name: 'Back to hub' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('accessibility smoke: buttons named, no emoji', () => {
    const { container } = setup();
    for (const el of screen.getAllByRole('button')) expect(el).toHaveAccessibleName();
    expect(hasEmoji(container.textContent ?? '')).toBe(false);
  });
});
