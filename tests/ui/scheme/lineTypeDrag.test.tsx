// @vitest-environment jsdom
/**
 * Drag a line type from the sidebar legend onto the board (test-first). Contract:
 *  - each legend entry (.se-legend li) is draggable; dragStart/dragEnd bracket the drag (dataTransfer may be absent).
 *  - while dragging a line type, lines that can take that type (setLineKind succeeds) and ports that can start one
 *    (connectTargets with that type is non-empty) get class is-drop-target and allow the drop (dragOver
 *    preventDefaults); others do not, and dropping on them does nothing. Columns and gaps don't take line types.
 *  - drop on a line: its type changes and Line settings opens for it.
 *  - drop on a port: the "Send to" list opens with only that type's targets; picking one draws a line of that type.
 *    With exactly one target the line is drawn at once.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SchemeEditor } from '../../../src/screens/scheme/SchemeEditor';
import { BUDGET, YEAR, defaultScheme, schemeWorld } from '../fixtures/scheme';

function setup() {
  const user = userEvent.setup();
  render(<SchemeEditor scheme={defaultScheme()} world={schemeWorld()} budget={BUDGET} year={YEAR} onSave={vi.fn()} onBack={vi.fn()} />);
  return user;
}

const legendItem = (label: string) =>
  [...document.querySelectorAll<HTMLElement>('.se-legend li')].find((li) => within(li).queryByText(label))!;
const startDrag = (label: string) => fireEvent.dragStart(legendItem(label));
const port = (name: string) => screen.getByRole('button', { name: `Connect from ${name}` });
const lineBtn = (name: RegExp) => screen.queryByRole('button', { name });
const POOL_TO_GS = /^Line: Application pool → General Scientists/;
const GS_TO_RE = /^Line: General Scientists · Reviewed → Relevant Experts/;
const RE_TO_FUNDED = /^Line: Relevant Experts · Reviewed → Funded/;
const kindSelect = () => within(screen.getByRole('dialog', { name: 'Line settings' })).getByRole('combobox', { name: 'Line type' });

describe('dragging a line type from the sidebar', () => {
  it('makes every legend entry draggable', () => {
    setup();
    const items = document.querySelectorAll('.se-legend li');
    expect(items.length).toBe(3);
    for (const li of items) expect(li).toHaveAttribute('draggable', 'true');
  });

  it('dropped on a line, changes its type and opens its settings', () => {
    setup();
    startDrag('Lottery');
    expect(fireEvent.dragOver(lineBtn(GS_TO_RE)!)).toBe(false);
    fireEvent.drop(lineBtn(GS_TO_RE)!);
    expect(kindSelect()).toHaveValue('lottery');
    expect(lineBtn(GS_TO_RE)).toHaveTextContent(/lottery/i);
  });

  it('only lines that can take the type accept it', () => {
    setup();
    startDrag('Best'); // nothing in the pool has been scored, so its line can't be Best
    expect(lineBtn(POOL_TO_GS)).not.toHaveClass('is-drop-target');
    expect(fireEvent.dragOver(lineBtn(POOL_TO_GS)!)).toBe(true);
    fireEvent.drop(lineBtn(POOL_TO_GS)!);
    expect(lineBtn(POOL_TO_GS)).toHaveTextContent(/lottery/i);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('highlights exactly the ports that can start that type', () => {
    setup();
    startDrag('Best');
    const targets = [...document.querySelectorAll('.se-port.is-drop-target')].map((el) => el.getAttribute('aria-label'));
    expect(targets).toEqual([
      'Connect from General Scientists · Reviewed',
      'Connect from General Scientists · Turned down',
      'Connect from Relevant Experts · Turned down',
    ]);
    expect(fireEvent.dragOver(port('Application pool'))).toBe(true);
  });

  it('dropped on a port, lists only that type’s targets and draws the picked line with that type', async () => {
    const user = setup();
    startDrag('Best');
    fireEvent.drop(port('General Scientists · Turned down'));
    fireEvent.dragEnd(legendItem('Best'));
    const picks = screen.getAllByRole('button', { name: /^Connect to / }).map((b) => b.getAttribute('aria-label'));
    expect(picks.sort()).toEqual(['Connect to Funded', 'Connect to Relevant Experts']);
    await user.click(screen.getByRole('button', { name: 'Connect to Funded' }));
    expect(lineBtn(/^Line: General Scientists · Turned down → Funded/)).toBeInTheDocument();
    expect(kindSelect()).toHaveValue('best');
  });

  it('draws the line at once when the type has only one target', () => {
    setup();
    startDrag('Best');
    fireEvent.drop(port('Relevant Experts · Turned down'));
    expect(lineBtn(/^Line: Relevant Experts · Turned down → Funded/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Connect to / })).toBeNull();
  });

  it('columns and gaps ignore line types; ports and lines ignore blocks', () => {
    setup();
    startDrag('Everyone');
    expect(document.querySelector('[data-drop-gap]')).toBeNull();
    expect(fireEvent.dragOver(document.querySelector('[data-drop-column="1"]')!)).toBe(true);
    fireEvent.dragEnd(legendItem('Everyone'));
    fireEvent.dragStart(screen.getByRole('button', { name: 'Add General Population' }));
    expect(document.querySelector('.se-port.is-drop-target, .se-linelabel.is-drop-target')).toBeNull();
    // A block dropped over a port lands in that port's column.
    fireEvent.drop(port('General Scientists · Reviewed'));
    expect(within(document.querySelector<HTMLElement>('[data-drop-column="1"]')!).getByRole('group', { name: 'General Population' })).toBeInTheDocument();
  });

  it('clears the highlights when the drag ends without a drop', () => {
    setup();
    startDrag('Best');
    fireEvent.dragOver(lineBtn(RE_TO_FUNDED)!);
    expect(lineBtn(RE_TO_FUNDED)).toHaveClass('is-drop-over');
    fireEvent.dragEnd(legendItem('Best'));
    expect(document.querySelector('.is-drop-target, .is-drop-over')).toBeNull();
  });
});
