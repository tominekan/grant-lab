// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { IdeaCollection } from '../../src/screens/IdeaCollection';
import type { IdeaCardView } from '../../src/game/views';
import { hasEmoji, ideaViews } from './fixtures/hub';

function setup(ideas: IdeaCardView[] = ideaViews(), total = 14) {
  const onBack = vi.fn();
  const utils = render(<IdeaCollection ideas={ideas} total={total} onBack={onBack} />);
  return { onBack, ideas, ...utils };
}

describe('IdeaCollection', () => {
  it('has a heading and the found count', () => {
    const { container } = setup();
    expect(screen.getByRole('heading', { level: 1, name: /idea collection/i })).toBeInTheDocument();
    expect(container.textContent).toMatch(/2 of 14 found/i);
  });

  it('shows 0 of N when nothing is found', () => {
    const { container } = setup(ideaViews([]));
    expect(container.textContent).toMatch(/0 of 14 found/i);
  });

  it('shows all found when everything is unlocked', () => {
    const { container } = setup(ideaViews(['a', 'b', 'c', 'd']), 4);
    expect(container.textContent).toMatch(/4 of 4 found/i);
    expect(screen.queryByText(/not found yet/i)).not.toBeInTheDocument();
  });

  it('unlocked cards show title and text', () => {
    const { ideas } = setup();
    for (const i of ideas.filter((x) => x.unlocked)) {
      expect(screen.getByText(i.title)).toBeInTheDocument();
      expect(screen.getByText(i.text)).toBeInTheDocument();
    }
  });

  it('locked cards say Not found yet and do not leak title or text', () => {
    const { ideas, container } = setup();
    expect(screen.getAllByText(/not found yet/i)).toHaveLength(2);
    for (const i of ideas.filter((x) => !x.unlocked)) {
      expect(container.textContent).not.toContain(i.title);
      expect(container.textContent).not.toContain(i.text);
      expect(container.innerHTML).not.toContain(i.title);
    }
  });

  it('Back to hub calls onBack', async () => {
    const { onBack } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Back to hub' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('accessibility smoke: buttons named, no emoji', () => {
    const { container } = setup();
    for (const el of screen.getAllByRole('button')) expect(el).toHaveAccessibleName();
    expect(hasEmoji(container.textContent ?? '')).toBe(false);
  });
});
