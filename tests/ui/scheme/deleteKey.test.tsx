// @vitest-environment jsdom
/**
 * Backspace or Delete removes the selected block or line (test-first). Contract:
 *  - handled on window, so it works wherever focus is (the open panel, the page body).
 *  - never while typing in a text-like input (the k box), and never while a dialog (Forecast) is open.
 *  - removal goes through applyEdit (removeReviewer / disconnect), so a block's lines go with it.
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

const group = (name: string) => screen.queryByRole('group', { name });
const lineBtn = (name: RegExp) => screen.queryByRole('button', { name });
const lines = () => screen.queryAllByRole('button', { name: /^Line:/ });
const GS_TO_RE = /^Line: General Scientists · Reviewed → Relevant Experts/;

describe('deleting with the keyboard', () => {
  it.each(['Backspace', 'Delete'])('%s removes the selected block and its lines', async (key) => {
    const user = setup();
    await user.click(screen.getByRole('button', { name: 'Relevant Experts settings' }));
    await user.keyboard(`{${key}}`);
    expect(group('Relevant Experts')).toBeNull();
    expect(lineBtn(GS_TO_RE)).toBeNull();
    expect(lineBtn(/→ Funded/)).toBeNull();
    expect(screen.queryByRole('dialog', { name: 'Block settings' })).toBeNull();
    expect(group('General Scientists')).toBeInTheDocument();
  });

  it('clicking a block itself selects it, so Backspace removes it', async () => {
    const user = setup();
    await user.click(within(group('Relevant Experts')!).getByText('Relevant Experts'));
    expect(screen.getByRole('dialog', { name: 'Block settings' })).toBeInTheDocument();
    await user.keyboard('{Backspace}');
    expect(group('Relevant Experts')).toBeNull();
  });

  it('clicking a port on a block does not select the block', async () => {
    const user = setup();
    await user.click(screen.getByRole('button', { name: 'Connect from Relevant Experts · Turned down' }));
    expect(screen.queryByRole('dialog', { name: 'Block settings' })).toBeNull();
    await user.keyboard('{Backspace}');
    expect(group('Relevant Experts')).toBeInTheDocument();
  });

  it('clicking Application pool or Funded selects nothing to delete', async () => {
    const user = setup();
    await user.click(within(group('Funded')!).getByText('Funded'));
    await user.click(within(group('Application pool')!).getByText('Application pool'));
    await user.keyboard('{Backspace}');
    expect(group('Funded')).toBeInTheDocument();
    expect(group('Application pool')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Block settings' })).toBeNull();
  });

  it('removes the selected line and nothing else', async () => {
    const user = setup();
    const before = lines().length;
    await user.click(lineBtn(GS_TO_RE)!);
    await user.keyboard('{Backspace}');
    expect(lineBtn(GS_TO_RE)).toBeNull();
    expect(lines()).toHaveLength(before - 1);
    expect(group('Relevant Experts')).toBeInTheDocument();
  });

  it('works when focus has left the panel', async () => {
    const user = setup();
    await user.click(lineBtn(GS_TO_RE)!);
    (document.activeElement as HTMLElement | null)?.blur();
    fireEvent.keyDown(document.body, { key: 'Backspace' });
    expect(lineBtn(GS_TO_RE)).toBeNull();
  });

  it('does nothing with no selection', async () => {
    const user = setup();
    const before = lines().length;
    await user.keyboard('{Backspace}{Delete}');
    expect(lines()).toHaveLength(before);
    expect(group('General Scientists')).toBeInTheDocument();
    expect(group('Relevant Experts')).toBeInTheDocument();
  });

  it('leaves Backspace alone while typing in the k box', async () => {
    const user = setup();
    await user.click(lineBtn(GS_TO_RE)!);
    const k = screen.getByRole('spinbutton', { name: 'How many' });
    await user.click(k);
    await user.keyboard('{Backspace}');
    expect(lineBtn(GS_TO_RE)).toBeInTheDocument();
  });

  it('still deletes when focus is on a quality bar slider', async () => {
    const user = setup();
    await user.click(screen.getByRole('button', { name: 'Relevant Experts settings' }));
    screen.getByRole('slider', { name: 'Quality bar' }).focus();
    await user.keyboard('{Backspace}');
    expect(group('Relevant Experts')).toBeNull();
  });

  it('ignores the keys while the forecast dialog is open', async () => {
    const user = setup();
    await user.click(lineBtn(/^Line: Relevant Experts · Reviewed → Funded/)!);
    await user.click(screen.getByRole('button', { name: 'Save scheme' }));
    expect(screen.getByRole('dialog', { name: 'Forecast' })).toBeInTheDocument();
    await user.keyboard('{Backspace}');
    expect(lineBtn(/^Line: Relevant Experts · Reviewed → Funded/)).toBeInTheDocument();
  });

  it('names the shortcut on the remove and delete buttons', async () => {
    const user = setup();
    await user.click(screen.getByRole('button', { name: 'Relevant Experts settings' }));
    expect(screen.getByRole('button', { name: 'Remove block' })).toHaveAttribute('aria-keyshortcuts', 'Backspace Delete');
    await user.click(lineBtn(GS_TO_RE)!);
    expect(screen.getByRole('button', { name: 'Delete line' })).toHaveAttribute('aria-keyshortcuts', 'Backspace Delete');
  });
});
