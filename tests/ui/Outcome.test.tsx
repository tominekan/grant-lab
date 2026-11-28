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
  it('shows stamp, title heading and next-morning headline', () => {
    const { view } = setup();
    expect(screen.getByText(view.stamp.text)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: view.title })).toBeInTheDocument();
    expect(screen.getByText(/the daily ledger\s*·\s*next morning/i)).toBeInTheDocument();
    expect(screen.getByText(view.headline)).toBeInTheDocument();
    expect(screen.getByText(view.explanation)).toBeInTheDocument();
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

  it('says "You chose A" after a choice, not in a quiet year', () => {
    const { unmount } = setup();
    expect(screen.getByText(/you chose a/i)).toBeInTheDocument();
    unmount();
    setup({ choiceLetter: null, choiceLabel: '' });
    expect(screen.queryByText(/you chose/i)).toBeNull();
  });

  it('shows B when B was chosen', () => {
    setup({ choiceLetter: 'B', choiceLabel: 'Say nothing' });
    expect(screen.getByText(/you chose b/i)).toBeInTheDocument();
  });

  it('Next calls onNext and nextUp is shown', async () => {
    const user = userEvent.setup();
    const { onNext, view } = setup();
    expect(screen.getByText(view.nextUp)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /next/i }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('when gameOver the button reads "See results" and still calls onNext', async () => {
    const user = userEvent.setup();
    const { onNext } = setup({ gameOver: true });
    expect(screen.queryByRole('button', { name: /^next/i })).toBeNull();
    await user.click(screen.getByRole('button', { name: /see results/i }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('contains no emoji', () => {
    const { container } = setup();
    expect(container.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});
