// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Title } from '../../src/screens/Title';
import { hasEmoji } from './fixtures/hub';

function setup(over: Partial<Parameters<typeof Title>[0]> = {}) {
  const props = {
    canContinue: false,
    continueYear: 3,
    onNewGame: vi.fn(),
    onContinue: vi.fn(),
    onHowTo: vi.fn(),
    ...over,
  };
  const utils = render(<Title {...props} />);
  return { props, ...utils };
}

describe('Title', () => {
  it('shows the game name as a heading', () => {
    setup();
    expect(screen.getByRole('heading', { name: /grant lab/i })).toBeInTheDocument();
  });

  it('How to Play calls onHowTo, without starting a new game', async () => {
    const { props } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'How to Play' }));
    expect(props.onHowTo).toHaveBeenCalledTimes(1);
    expect(props.onNewGame).not.toHaveBeenCalled();
  });

  it('New game calls onNewGame', async () => {
    const { props } = setup();
    await userEvent.click(screen.getByRole('button', { name: /new game/i }));
    expect(props.onNewGame).toHaveBeenCalledTimes(1);
    expect(props.onContinue).not.toHaveBeenCalled();
  });

  it('hides Continue when there is no save', () => {
    setup({ canContinue: false });
    expect(screen.queryByRole('button', { name: /continue/i })).not.toBeInTheDocument();
  });

  it('shows Continue with the year and calls onContinue', async () => {
    const { props } = setup({ canContinue: true, continueYear: 3 });
    const btn = screen.getByRole('button', { name: /continue/i });
    expect(btn).toHaveTextContent(/year 3 of 10/i);
    await userEvent.click(btn);
    expect(props.onContinue).toHaveBeenCalledTimes(1);
    expect(props.onNewGame).not.toHaveBeenCalled();
  });

  it('shows Continue for year 10 too', () => {
    setup({ canContinue: true, continueYear: 10 });
    expect(screen.getByRole('button', { name: /continue/i })).toHaveTextContent(/year 10 of 10/i);
  });

  it('accessibility smoke: buttons named, no emoji', () => {
    const { container } = setup({ canContinue: true });
    for (const el of screen.getAllByRole('button')) expect(el).toHaveAccessibleName();
    for (const el of screen.queryAllByRole('link')) expect(el).toHaveAccessibleName();
    expect(hasEmoji(container.textContent ?? '')).toBe(false);
  });
});
