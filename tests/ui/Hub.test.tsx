// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Hub } from '../../src/screens/Hub';
import type { HubView } from '../../src/game/views';
import { hasEmoji, hubView } from './fixtures/hub';

function setup(over: Partial<HubView> = {}) {
  const onNext = vi.fn();
  const onOpen = vi.fn();
  const onRestart = vi.fn();
  const view = hubView(over);
  const utils = render(<Hub view={view} onNext={onNext} onOpen={onOpen} onRestart={onRestart} />);
  return { onNext, onOpen, onRestart, view, ...utils };
}

async function openMenu() {
  await userEvent.click(screen.getByRole('button', { name: /menu/i }));
}

describe('Hub stats', () => {
  it('shows public trust, budget, year, grants and ideas', () => {
    const { container } = setup();
    expect(screen.getByText('72')).toBeInTheDocument();
    expect(screen.getByText(/\/\s*100/)).toBeInTheDocument();
    expect(screen.getByText('$14k')).toBeInTheDocument();
    expect(screen.getByText(/year 3 of 10/i)).toBeInTheDocument();
    expect(screen.getByText('16')).toBeInTheDocument();
    expect(container.textContent).toMatch(/5\s*\/\s*14/);
    expect(container.textContent).toMatch(/grants funded/i);
    expect(container.textContent).toMatch(/public trust/i);
  });

  it('never shows a trustworthiness stat', () => {
    const { container } = setup();
    expect(container.textContent).not.toMatch(/trustworth/i);
  });

  it('trust bar has an accessible name and value', () => {
    setup();
    const meter = screen.queryByRole('meter', { name: /public trust/i }) ?? screen.getByRole('progressbar', { name: /public trust/i });
    expect(meter).toHaveAttribute('aria-valuenow', '72');
    expect(meter).toHaveAttribute('aria-valuemin', '0');
    expect(meter).toHaveAttribute('aria-valuemax', '100');
  });

  it('hides the In limbo stat when backlog is 0', () => {
    setup({ backlog: 0 });
    expect(screen.queryByText(/in limbo/i)).not.toBeInTheDocument();
  });

  it('shows the In limbo stat when backlog > 0', () => {
    setup({ backlog: 10 });
    expect(screen.getByText(/in limbo/i)).toBeInTheDocument();
    expect(screen.getByText('10')).toBeInTheDocument();
  });

  it('shows the mission badge title, and copes with no mission', () => {
    const { unmount } = setup();
    expect(screen.getByText(/bold ideas/i)).toBeInTheDocument();
    unmount();
    setup({ mission: null });
    expect(screen.getByText(/year 3 of 10/i)).toBeInTheDocument();
    expect(screen.queryByText(/bold ideas/i)).not.toBeInTheDocument();
  });

  it('shows last-year summary only when present', () => {
    const { unmount } = setup();
    expect(screen.getByText(/fast, but narrow/i)).toBeInTheDocument();
    expect(screen.getByText(/last year/i)).toBeInTheDocument();
    unmount();
    setup({ lastYearSummary: null });
    expect(screen.queryByText(/last year/i)).not.toBeInTheDocument();
  });

  it('shows the up-next teaser', () => {
    setup();
    expect(screen.getByText(/reporter has been asking questions/i)).toBeInTheDocument();
  });
});

describe('Hub navigation', () => {
  it('Next calls onNext', async () => {
    const { onNext } = setup();
    await userEvent.click(screen.getByRole('button', { name: /^next$/i }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it.each([
    [/^edit scheme/i, 'scheme'],
    [/^reviewers/i, 'reviewers'],
    [/^idea collection/i, 'ideas'],
    [/^newsroom/i, 'newsroom'],
    [/^how to play/i, 'howTo'],
  ])('tile %s opens %s', async (name, target) => {
    const { onOpen, onNext } = setup();
    await userEvent.click(screen.getByRole('button', { name }));
    expect(onOpen).toHaveBeenCalledWith(target);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onNext).not.toHaveBeenCalled();
  });

  it('Edit Scheme tile mentions block count and yearly cost', () => {
    setup({ reviewerBlocks: 3, schemeYearlyCost: 8000 });
    const tile = screen.getByRole('button', { name: /^edit scheme/i });
    expect(tile).toHaveTextContent(/3 reviewer blocks/i);
    expect(tile).toHaveTextContent('$8k');
  });

  it('Edit Scheme tile handles a single block', () => {
    setup({ reviewerBlocks: 1, schemeYearlyCost: 4500 });
    const tile = screen.getByRole('button', { name: /^edit scheme/i });
    expect(tile).toHaveTextContent(/1 reviewer block/i);
    expect(tile).toHaveTextContent('$4.5k');
  });
});

describe('Hub menu and restart', () => {
  it('menu offers Restart game', async () => {
    setup();
    await openMenu();
    expect(screen.getByRole('button', { name: /restart game/i })).toBeInTheDocument();
  });

  it('Restart asks for confirmation before calling onRestart', async () => {
    const { onRestart } = setup();
    await openMenu();
    await userEvent.click(screen.getByRole('button', { name: /restart game/i }));
    expect(onRestart).not.toHaveBeenCalled();
    const dialog = screen.getByRole('alertdialog', {}) ?? screen.getByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: /^(yes|confirm|restart)/i });
    await userEvent.click(confirm);
    expect(onRestart).toHaveBeenCalledTimes(1);
  });

  it('cancelling the confirmation does not restart', async () => {
    const { onRestart } = setup();
    await openMenu();
    await userEvent.click(screen.getByRole('button', { name: /restart game/i }));
    const dialog = screen.getByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: /cancel|keep playing|no/i }));
    expect(onRestart).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});

describe('Hub edge cases', () => {
  it('trust 0', () => {
    setup({ publicTrust: 0 });
    const meter = screen.queryByRole('meter') ?? screen.getByRole('progressbar');
    expect(meter).toHaveAttribute('aria-valuenow', '0');
  });

  it('trust 100', () => {
    setup({ publicTrust: 100 });
    const meter = screen.queryByRole('meter') ?? screen.getByRole('progressbar');
    expect(meter).toHaveAttribute('aria-valuenow', '100');
    expect(screen.getByText('100')).toBeInTheDocument();
  });

  it('budget 0', () => {
    setup({ budget: 0 });
    expect(screen.getByText('$0k')).toBeInTheDocument();
  });

  it('negative budget uses a real minus sign', () => {
    setup({ budget: -3000 });
    expect(screen.getByText('−$3k')).toBeInTheDocument();
  });

  it('very long up-next text renders', () => {
    const long = 'A very long teaser about the next scenario. '.repeat(30).trim();
    const { container } = setup({ upNext: long });
    expect(container.textContent).toContain(long);
  });
});

describe('Hub accessibility', () => {
  it('buttons and links have names, no emoji', () => {
    const { container } = setup({ backlog: 4 });
    for (const el of screen.getAllByRole('button')) expect(el).toHaveAccessibleName();
    for (const el of screen.queryAllByRole('link')) expect(el).toHaveAccessibleName();
    expect(hasEmoji(container.textContent ?? '')).toBe(false);
  });
});
