// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Hub } from '../../src/screens/Hub';
import type { HubView } from '../../src/game/views';
import { hasEmoji, hubView, ideaViews } from './fixtures/hub';

function setup(over: Partial<HubView> = {}) {
  const onNext = vi.fn();
  const onOpen = vi.fn();
  const onRestart = vi.fn();
  const onCloseIdea = vi.fn();
  const view = hubView(over);
  const utils = render(<Hub view={view} onNext={onNext} onOpen={onOpen} onRestart={onRestart} onCloseIdea={onCloseIdea} />);
  return { onNext, onOpen, onRestart, onCloseIdea, view, ...utils };
}

describe('after a decision', () => {
  const moved = (c: HTMLElement) => c.querySelector<HTMLElement>('.bar__moved');

  it('shows the idea it unlocked on a card that can be closed', async () => {
    const [idea] = ideaViews();
    const { onCloseIdea } = setup({ newIdea: idea! });
    const card = within(screen.getByRole('status'));
    expect(card.getByText(/new idea unlocked/i)).toBeInTheDocument();
    expect(card.getByText(`No. ${idea!.number} of 14`)).toBeInTheDocument();
    expect(card.getByRole('heading', { name: idea!.title })).toBeInTheDocument();
    expect(card.getByText(idea!.text)).toBeInTheDocument();
    await userEvent.click(card.getByRole('button', { name: 'Close' }));
    expect(onCloseIdea).toHaveBeenCalledTimes(1);
  });

  it('picks out how much trust moved', () => {
    const lost = setup({ publicTrust: 66, trustChange: -6 });
    expect(screen.getByText('−6')).toBeInTheDocument();
    expect(moved(lost.container)!.style.width).toBe('6%');
    expect(moved(lost.container)).toHaveClass('bar__moved--bad');
    expect(lost.container.querySelector<HTMLElement>('.bar__fill')!.style.width).toBe('66%');
    lost.unmount();
    const gained = setup({ publicTrust: 75, trustChange: 3 });
    expect(screen.getByText('+3')).toBeInTheDocument();
    expect(gained.container.querySelector<HTMLElement>('.bar__fill')!.style.width).toBe('72%');
  });

  it('shows neither when nothing changed', () => {
    const { container } = setup();
    expect(screen.queryByRole('status')).toBeNull();
    expect(moved(container)).toBeNull();
  });
});

describe('a broken promise', () => {
  it('warns with the rule and a way to fix it, and leaves Next working', async () => {
    const { onOpen, onNext } = setup({ brokenPromises: [{ name: 'your promise to draw lots', rule: 'Every line into Funded has to be a Lottery until the end of year 5.' }] });
    const card = within(screen.getByRole('status'));
    expect(card.getByRole('heading', { name: 'You’re breaking your promise to draw lots' })).toBeInTheDocument();
    expect(card.getByText(/has to be a Lottery until the end of year 5/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /fix it/i }));
    expect(onOpen).toHaveBeenCalledWith('scheme');
    await userEvent.click(screen.getByRole('button', { name: /^next$/i }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('names each one when there are several', () => {
    setup({ brokenPromises: [{ name: 'your deal with the donor', rule: 'One.' }, { name: 'your promise to draw lots', rule: 'Two.' }] });
    expect(screen.getByRole('heading', { name: 'You’re breaking your deal with the donor' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'You’re breaking your promise to draw lots' })).toBeInTheDocument();
    expect(screen.getByText('Two.')).toBeInTheDocument();
  });
});

describe('Hub stats', () => {
  it('shows public trust, budget, year and ideas', () => {
    const { container } = setup();
    expect(screen.getByText('72')).toBeInTheDocument();
    expect(screen.getByText(/\/\s*100/)).toBeInTheDocument();
    expect(screen.getByText('Budget left').parentElement).toHaveTextContent('$6k / $14k');
    expect(screen.getByText(/year 3 of 10/i)).toBeInTheDocument();
    expect(screen.getByText('5 of 14 found')).toBeInTheDocument();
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

  it('shows the year and no mission badge', () => {
    setup();
    expect(screen.getByText(/year 3 of 10/i)).toBeInTheDocument();
    expect(screen.queryByText(/mission/i)).not.toBeInTheDocument();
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
    [/^idea collection/i, 'ideas'],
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

describe('Hub restart', () => {
  it('Restart asks for confirmation before calling onRestart', async () => {
    const { onRestart } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Restart' }));
    expect(onRestart).not.toHaveBeenCalled();
    const dialog = screen.getByRole('alertdialog', {}) ?? screen.getByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: /^(yes|confirm|restart)/i });
    await userEvent.click(confirm);
    expect(onRestart).toHaveBeenCalledTimes(1);
  });

  it('cancelling the confirmation does not restart', async () => {
    const { onRestart } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Restart' }));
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
});

describe('Hub accessibility', () => {
  it('buttons and links have names, no emoji', () => {
    const { container } = setup();
    for (const el of screen.getAllByRole('button')) expect(el).toHaveAccessibleName();
    for (const el of screen.queryAllByRole('link')) expect(el).toHaveAccessibleName();
    expect(hasEmoji(container.textContent ?? '')).toBe(false);
  });
});
