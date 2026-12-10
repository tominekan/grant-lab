// @vitest-environment jsdom
/**
 * Drag a palette block onto the board (test-first). Contract:
 *  - palette buttons "Add <Label>" are draggable; dragStart/dragEnd bracket a drag (dataTransfer may be absent).
 *  - columns carry data-drop-column="<n>" always; while dragging, gaps carry data-drop-gap="<n>" (aria-hidden).
 *  - dragOver only preventDefaults during a palette drag; hovered target gets class is-drop-over.
 *  - drop on a column adds there; drop on a gap inserts a new column, shifting later ones right.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SchemeEditor } from '../../../src/screens/scheme/SchemeEditor';
import type { Scheme } from '../../../src/sim/types';
import { BUDGET, YEAR, defaultScheme, schemeWorld } from '../fixtures/scheme';

function setup(scheme: Scheme = defaultScheme()) {
  const user = userEvent.setup();
  const utils = render(
    <SchemeEditor scheme={scheme} world={schemeWorld()} budget={BUDGET} year={YEAR} onSave={vi.fn()} onBack={vi.fn()} />,
  );
  return { user, ...utils };
}

const emptyScheme = (): Scheme => ({ reviewers: [], lines: [], grantSlots: 8 });
const addBtn = (label: string) => screen.getByRole('button', { name: `Add ${label}` });
const col = (n: number) => document.querySelector<HTMLElement>(`[data-drop-column="${n}"]`)!;
const gap = (n: number) => document.querySelector<HTMLElement>(`[data-drop-gap="${n}"]`)!;
const gapNumbers = () =>
  [...document.querySelectorAll('[data-drop-gap]')].map((g) => g.getAttribute('data-drop-gap'));
const columnCount = () => document.querySelectorAll('[data-drop-column]').length;
const startDrag = (label = 'General Population') => fireEvent.dragStart(addBtn(label));
const inCol = (n: number, name: string) => within(col(n)).queryByRole('group', { name });

describe('palette drag source', () => {
  it('makes every Add button draggable', () => {
    setup();
    const buttons = within(screen.getByRole('group', { name: 'Add to scheme' })).getAllByRole('button', { name: /^Add / });
    expect(buttons.length).toBe(5);
    for (const b of buttons) expect(b).toHaveAttribute('draggable', 'true');
  });
});

describe('gap drop zones', () => {
  it('are absent until a drag starts', () => {
    setup();
    expect(gapNumbers()).toEqual([]);
  });

  it('appear before each column and after the last, aria-hidden', () => {
    setup();
    startDrag();
    expect(gapNumbers()).toEqual(['1', '2', '3']);
    for (const g of document.querySelectorAll('[data-drop-gap]')) expect(g).toHaveAttribute('aria-hidden', 'true');
  });

  it('is a single gap 1 when there are no reviewer columns', () => {
    setup(emptyScheme());
    startDrag();
    expect(gapNumbers()).toEqual(['1']);
  });

  it('disappear on dragEnd without a drop, adding nothing', () => {
    setup();
    startDrag();
    fireEvent.dragEnd(addBtn('General Population'));
    expect(gapNumbers()).toEqual([]);
    expect(columnCount()).toBe(2);
    expect(screen.queryByRole('group', { name: 'General Population' })).toBeNull();
  });
});

describe('dropping', () => {
  it('on an existing column adds the block there', () => {
    setup();
    startDrag();
    fireEvent.drop(col(1));
    expect(inCol(1, 'General Population')).toBeInTheDocument();
    expect(inCol(1, 'General Scientists')).toBeInTheDocument();
    expect(columnCount()).toBe(2);
    expect(gapNumbers()).toEqual([]);
  });

  it('on gap 1 makes a new first column and shifts the others right', () => {
    setup();
    startDrag();
    fireEvent.drop(gap(1));
    expect(columnCount()).toBe(3);
    expect(inCol(1, 'General Population')).toBeInTheDocument();
    expect(inCol(2, 'General Scientists')).toBeInTheDocument();
    expect(inCol(3, 'Relevant Experts')).toBeInTheDocument();
    expect(within(col(1)).getByText('Column 1')).toBeInTheDocument();
  });

  it('on a middle gap splits the columns', () => {
    setup();
    startDrag('Relevant Experts');
    fireEvent.drop(gap(2));
    expect(inCol(1, 'General Scientists')).toBeInTheDocument();
    expect(inCol(2, 'Relevant Experts 2')).toBeInTheDocument();
    expect(inCol(3, 'Relevant Experts')).toBeInTheDocument();
  });

  it('on the end gap appends a column', () => {
    setup();
    startDrag();
    fireEvent.drop(gap(3));
    expect(columnCount()).toBe(3);
    expect(inCol(3, 'General Population')).toBeInTheDocument();
    expect(inCol(2, 'Relevant Experts')).toBeInTheDocument();
  });

  it('on the only gap of an empty board creates column 1', () => {
    setup(emptyScheme());
    startDrag();
    fireEvent.drop(gap(1));
    expect(columnCount()).toBe(1);
    expect(inCol(1, 'General Population')).toBeInTheDocument();
  });

  it('opens Block settings for the new block', () => {
    setup();
    startDrag();
    fireEvent.drop(gap(1));
    const dialog = screen.getByRole('dialog', { name: 'Block settings' });
    expect(within(dialog).getByRole('combobox', { name: 'Block type' })).toHaveValue('generalPopulation');
  });

  it('numbers a second block of the same type', () => {
    setup();
    startDrag();
    fireEvent.drop(col(1));
    fireEvent.dragEnd(addBtn('General Population'));
    startDrag();
    fireEvent.drop(col(2));
    expect(screen.getByRole('group', { name: 'General Population' })).toBeInTheDocument();
    expect(inCol(2, 'General Population 2')).toBeInTheDocument();
  });
});

describe('drop permission and hover', () => {
  it('allows drop (preventDefault) only during a palette drag', () => {
    setup();
    expect(fireEvent.dragOver(col(1))).toBe(true);
    startDrag();
    expect(fireEvent.dragOver(col(1))).toBe(false);
    expect(fireEvent.dragOver(gap(2))).toBe(false);
    fireEvent.dragEnd(addBtn('General Population'));
    expect(fireEvent.dragOver(col(1))).toBe(true);
  });

  it('ignores a foreign drop with no palette drag', () => {
    setup();
    fireEvent.drop(col(1));
    expect(columnCount()).toBe(2);
    expect(screen.queryByRole('group', { name: 'General Population' })).toBeNull();
    expect(screen.queryByRole('dialog', { name: 'Block settings' })).toBeNull();
  });

  it('marks the hovered column or gap with is-drop-over until it leaves, drops or ends', () => {
    setup();
    startDrag();
    fireEvent.dragOver(col(2));
    expect(col(2)).toHaveClass('is-drop-over');
    fireEvent.dragLeave(col(2));
    expect(col(2)).not.toHaveClass('is-drop-over');
    fireEvent.dragOver(gap(1));
    expect(gap(1)).toHaveClass('is-drop-over');
    fireEvent.dragEnd(addBtn('General Population'));
    expect(document.querySelector('.is-drop-over')).toBeNull();
    startDrag();
    // A cancelled drag must not leave its last slot highlighted when the next drag starts.
    expect(document.querySelector('.is-drop-over')).toBeNull();
    fireEvent.dragOver(col(1));
    fireEvent.drop(col(1));
    expect(document.querySelector('.is-drop-over')).toBeNull();
  });
});

describe('hint and keyboard alternative', () => {
  it('mentions dragging in the footer hint', () => {
    setup();
    expect(screen.getByText(/drag/i, { selector: '.se-footer__hint, .se-footer__hint *' })).toBeInTheDocument();
  });

  it('still adds a block by clicking', async () => {
    const { user } = setup();
    await user.click(addBtn('General Population'));
    expect(screen.getByRole('group', { name: 'General Population' })).toBeInTheDocument();
  });
});
