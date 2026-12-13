// @vitest-environment jsdom
/** Ctrl/Cmd + Z steps the draft back one edit; Ctrl/Cmd + Shift + Z or Ctrl + Y steps it forward again. */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SchemeEditor } from '../../../src/screens/scheme/SchemeEditor';
import { BUDGET, defaultScheme, schemeWorld } from '../fixtures/scheme';

const UNDO = '{Control>}z{/Control}';
const REDO = '{Control>}{Shift>}z{/Shift}{/Control}';

function setup() {
  const user = userEvent.setup();
  const onSave = vi.fn();
  const onBack = vi.fn();
  const start = defaultScheme();
  render(<SchemeEditor scheme={start} world={schemeWorld()} budget={BUDGET} onSave={onSave} onBack={onBack} />);
  const click = (name: string | RegExp) => user.click(screen.getByRole('button', { name }));
  /** Save, and return the scheme that was saved. */
  const saved = async () => {
    await click(/save scheme/i);
    return onSave.mock.lastCall![0];
  };
  return { user, onBack, start, click, saved };
}
const block = (name: string) => screen.queryByRole('group', { name });

describe('undo and redo', () => {
  it.each([
    ['Ctrl', UNDO],
    ['Cmd', '{Meta>}z{/Meta}'],
  ])('%s + Z brings back a removed block with its lines', async (_name, keys) => {
    const { user, start, click, saved } = setup();
    await click('Relevant Experts settings');
    await user.keyboard('{Backspace}');
    expect(block('Relevant Experts')).toBeNull();
    await user.keyboard(keys);
    expect(block('Relevant Experts')).toBeInTheDocument();
    expect(await saved()).toEqual(start);
  });

  it('steps back through several edits, then forward again', async () => {
    const { user, start, click, saved } = setup();
    await click('More grants');
    await click('More grants');
    await click('Add General Population');
    await user.keyboard(UNDO);
    expect(block('General Population')).toBeNull();
    await user.keyboard(UNDO + UNDO);
    expect(await saved()).toEqual(start);
    await user.keyboard(REDO + '{Control>}y{/Control}');
    expect((await saved()).grantSlots).toBe(start.grantSlots + 2);
    await user.keyboard(REDO);
    expect(block('General Population')).toBeInTheDocument();
  });

  it('does nothing when there is nothing to undo or redo', async () => {
    const { user, start, saved } = setup();
    await user.keyboard(UNDO + REDO);
    expect(await saved()).toEqual(start);
  });

  it('a new edit clears what could be redone', async () => {
    const { user, start, click, saved } = setup();
    await click('More grants');
    await user.keyboard(UNDO);
    await click('Fewer grants');
    await user.keyboard(REDO);
    expect((await saved()).grantSlots).toBe(start.grantSlots - 1);
  });

  it('undoes a change made in the settings card, and closes the card', async () => {
    const { user, start, click, saved } = setup();
    await click('Relevant Experts settings');
    const card = screen.getByRole('dialog', { name: 'Block settings' });
    await user.selectOptions(within(card).getByLabelText('Block type'), 'General Population');
    await user.keyboard(UNDO);
    expect(screen.queryByRole('dialog', { name: 'Block settings' })).toBeNull();
    expect(await saved()).toEqual(start);
  });

  it('has Undo and Redo buttons, which only work when there is something to undo or redo', async () => {
    const { start, click, saved } = setup();
    const undo = screen.getByRole('button', { name: 'Undo' });
    const redo = screen.getByRole('button', { name: 'Redo' });
    expect(undo).toBeDisabled();
    expect(redo).toBeDisabled();
    await click('More grants');
    expect(undo).toBeEnabled();
    await click('Undo');
    expect(undo).toBeDisabled();
    expect(await saved()).toEqual(start);
    await click('Redo');
    expect(redo).toBeDisabled();
    expect((await saved()).grantSlots).toBe(start.grantSlots + 1);
  });

  it('leaving after undoing everything does not ask about unsaved changes', async () => {
    const { user, onBack, click } = setup();
    await click('More grants');
    await user.keyboard(UNDO);
    await click('Back to hub');
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('ignores the keys while the discard dialog is open', async () => {
    const { user, start, click, saved } = setup();
    await click('More grants');
    await click('Back to hub');
    await user.keyboard(UNDO);
    await click(/keep editing/i);
    expect((await saved()).grantSlots).toBe(start.grantSlots + 1);
  });
});
