// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Outcome } from '../../src/screens/Outcome';
import { outcomeView } from './fixtures/story';

function setup(over = {}) {
  const onNext = vi.fn();
  const view = outcomeView(over);
  const utils = render(<Outcome view={view} onNext={onNext} />);
  return { onNext, view, ...utils };
}

describe('Outcome screen', () => {
  it('shows the choice, the next-morning headline and what it means', () => {
    const { view } = setup();
    expect(screen.getByRole('heading', { name: view.headline })).toBeInTheDocument();
    expect(screen.getByText(view.choiceLabel)).toBeInTheDocument();
    expect(screen.getByText(view.explanation!)).toBeInTheDocument();
  });

  it('shows every stat change row', () => {
    const { view } = setup();
    for (const c of view.changes) {
      expect(screen.getByText(c.label, { exact: false })).toBeInTheDocument();
      expect(screen.getByText(c.detail, { exact: false })).toBeInTheDocument();
      if (c.note) expect(screen.getByText(c.note, { exact: false })).toBeInTheDocument();
      expect(screen.getAllByText(c.delta).length).toBeGreaterThan(0);
    }
  });

  it('with no explanation, drops the choice heading too', () => {
    const { view } = setup({ explanation: undefined });
    expect(screen.queryByText(view.choiceLabel)).toBeNull();
    expect(screen.getByText(view.idea!.title)).toBeInTheDocument();
  });

  it('draws public trust as a bar, with the part that changed picked out', () => {
    const row = (before: number, after: number, tone: 'good' | 'bad') => ({
      label: 'Public trust',
      detail: `${before} → ${after}`,
      delta: '',
      tone,
      bar: { before, after },
    });
    const widths = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('.changes__bar > span')].map((s) => s.style.width);
    const lost = setup({ changes: [row(72, 66, 'bad')] });
    expect(widths(lost.container)).toEqual(['66%', '6%']);
    expect(lost.container.querySelector('.changes__moved--bad')).not.toBeNull();
    lost.unmount();
    const gained = setup({ changes: [row(72, 75, 'good')] });
    expect(widths(gained.container)).toEqual(['72%', '3%']);
    expect(gained.container.querySelector('.changes__moved--good')).not.toBeNull();
  });

  it('shows the unlocked idea card when present', () => {
    const { view } = setup();
    expect(screen.getByText(/new idea unlocked/i)).toBeInTheDocument();
    expect(screen.getByText(/no\. 06 of 14/i)).toBeInTheDocument();
    expect(screen.getByText(view.idea!.title)).toBeInTheDocument();
    expect(screen.getByText(view.idea!.text)).toBeInTheDocument();
  });

  it('omits the idea card when idea is null', () => {
    setup({ idea: null });
    expect(screen.queryByText(/new idea unlocked/i)).toBeNull();
    expect(screen.queryByText(/of 14/i)).toBeNull();
  });

  it('Next calls onNext', async () => {
    const user = userEvent.setup();
    const { onNext } = setup();
    await user.click(screen.getByRole('button', { name: /next/i }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('on the last screen the button reads "See results" and still calls onNext', async () => {
    const user = userEvent.setup();
    const { onNext } = setup({ lastScreen: true });
    expect(screen.queryByRole('button', { name: /^next/i })).toBeNull();
    await user.click(screen.getByRole('button', { name: /see results/i }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('contains no emoji', () => {
    const { container } = setup();
    expect(container.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});
