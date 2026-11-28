// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Reviewers } from '../../src/screens/Reviewers';
import { hasEmoji, reviewerTypeViews, UNDERREP_TOOLTIP_TEXT } from './fixtures/hub';

function setup(types = reviewerTypeViews()) {
  const onBack = vi.fn();
  const onEditScheme = vi.fn();
  const utils = render(<Reviewers types={types} onBack={onBack} onEditScheme={onEditScheme} />);
  return { onBack, onEditScheme, types, ...utils };
}

describe('Reviewers', () => {
  it('has a Reviewers heading', () => {
    setup();
    expect(screen.getByRole('heading', { level: 1, name: /reviewers/i })).toBeInTheDocument();
  });

  it('lists all five reviewer types', () => {
    const { types } = setup();
    for (const t of types) expect(screen.getByText(t.label)).toBeInTheDocument();
    expect(types).toHaveLength(5);
  });

  it('shows C, S, Q and D values for each type', () => {
    const { container } = setup();
    const text = container.textContent ?? '';
    for (const letter of ['C', 'S', 'Q', 'D']) expect(text).toContain(letter);
    // Relevant Experts: C8 S4 Q9 D3, in some separated form.
    const row = screen.getByText('Relevant Experts').closest('li, article, tr, section, div') as HTMLElement;
    const rowText = row.parentElement?.textContent ?? '';
    expect(rowText).toMatch(/8/);
    expect(rowText).toMatch(/9/);
  });

  it('shows how many of each type are in the scheme', () => {
    const { container } = setup();
    expect(container.textContent).toMatch(/in your scheme/i);
    expect(container.textContent).toMatch(/4\s*in your scheme|in your scheme\s*[:·-]?\s*4/i);
  });

  it('underrepresented tooltip text is visible without hovering', () => {
    setup();
    expect(screen.getAllByText(UNDERREP_TOOLTIP_TEXT).length).toBe(2);
  });

  it('mainstream types have no tooltip text', () => {
    setup(reviewerTypeViews().map((t) => ({ ...t, tooltip: undefined })));
    expect(screen.queryByText(UNDERREP_TOOLTIP_TEXT)).not.toBeInTheDocument();
  });

  it('Edit Scheme calls onEditScheme', async () => {
    const { onEditScheme, onBack } = setup();
    await userEvent.click(screen.getByRole('button', { name: /edit scheme/i }));
    expect(onEditScheme).toHaveBeenCalledTimes(1);
    expect(onBack).not.toHaveBeenCalled();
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
