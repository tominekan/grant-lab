// @vitest-environment jsdom
/**
 * SchemeEditor UI tests (test-first). ACCESSIBILITY HOOKS the implementation must follow:
 *
 * Header
 *  - button "Back to hub" -> onBack. Text "Year <n>" and the yearly cost with "of $14k" (formatMoney(budget)).
 * Palette
 *  - region/group named "Add to scheme"; one button per reviewer type named "Add <Label>"
 *    (e.g. "Add Relevant Experts"). Adds to a NEW column at the right.
 * Board
 *  - every block is role="group" named by its label: "Application pool", "Funded", and reviewers by
 *    schemeConfig label; the first of a type is plain, later ones get " 2", " 3" ... ("General Scientists 2").
 *  - Pool and Funded have no remove button.
 *  - each reviewer group has a button "<label> settings"; opens non-modal role="dialog" named "Block settings"
 *    containing: one range input "Quality bar", a select "Block type" (option labels = type
 *    labels), button "Remove block", and (Underrepresented types only) the tooltip text.
 *    Removing the block closes the panel.
 *  - ports: button "Connect from <label> · <Port>" with Port in Reviewed | Turned down;
 *    the pool's is "Connect from Application pool". It opens a list of buttons "Connect to <target label>"
 *    (only targets from connectTargets). Clicking one calls applyEdit connect and closes the list.
 *  - blockWarnings text is rendered inside the block's group.
 *  - Funded group: buttons "Decrease grant slots" / "Increase grant slots" and text showing the number of slots.
 * Lines
 *  - each line is a button named "Line: <from label> · <Port> → <to label>" (pool lines: "Line: Application pool → X";
 *    the accessible name may carry a suffix such as the kind). Try-again lines show the text "next year".
 *  - activating a line opens non-modal role="dialog" named "Line settings": select "Line type" (option values are
 *    LineKind ids; labels Best, Lottery, Everyone, Try again next year; invalid kinds are
 *    disabled OR rejected with a role="alert" holding the applyEdit error), a radio group "How many" (Few, Some, Many; only
 *    on Best and Lottery lines that don't end at Funded) with a note on the trade-off, button "Delete line".
 * Save
 *  - button "Save scheme". Invalid draft -> role="alert" listing validateScheme errors, no dialog, no onSave.
 *    Valid -> role="dialog" named "Forecast": heading, ONE table (row header + two cells per row; rows Speed, Cost,
 *    Quality, Diversity, Proposals in limbo), the text "Budget left after this year", buttons "Keep editing" and
 *    "Confirm and return to hub" (disabled with a reason mentioning "afford" when over budget). Nothing after the table
 *    but the buttons. Escape closes it; focus moves inside when it opens.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SchemeEditor } from '../../../src/screens/scheme/SchemeEditor';
import { blockWarnings } from '../../../src/game/schemeEditor';
import { schemeConfig } from '../../../src/sim/config';
import { validateScheme } from '../../../src/sim/validate';
import type { Scheme } from '../../../src/sim/types';
import {
  BUDGET,
  YEAR,
  defaultScheme,
  fanOutScheme,
  noLinesScheme,
  schemeWorld,
  warningScheme,
} from '../fixtures/scheme';

function setup(scheme: Scheme = defaultScheme(), budget = BUDGET) {
  const onSave = vi.fn();
  const onBack = vi.fn();
  const user = userEvent.setup();
  render(<SchemeEditor scheme={scheme} world={schemeWorld()} budget={budget} year={YEAR} onSave={onSave} onBack={onBack} />);
  return { user, onSave, onBack };
}

const group = (name: string) => screen.getByRole('group', { name });
const lineBtn = (re: RegExp) => screen.getByRole('button', { name: re });

describe('layout', () => {
  it('shows the palette, fixed blocks, header info and no remove buttons on them', () => {
    const { onBack } = setup();
    const palette = screen.getByRole('group', { name: 'Add to scheme' });
    for (const t of Object.values(schemeConfig.blocks))
      expect(within(palette).getByRole('button', { name: `Add ${t.label}` })).toBeInTheDocument();
    expect(group('Application pool')).toBeInTheDocument();
    expect(group('Funded')).toBeInTheDocument();
    expect(within(group('Application pool')).queryByRole('button', { name: /remove/i })).toBeNull();
    expect(within(group('Funded')).queryByRole('button', { name: /remove/i })).toBeNull();
    expect(group('General Scientists')).toBeInTheDocument();
    expect(group('Relevant Experts')).toBeInTheDocument();
    expect(screen.getByText(/Year 3/)).toBeInTheDocument();
    expect(screen.getByText(/of \$14k/)).toBeInTheDocument();
    screen.getByRole('button', { name: 'Back to hub' }).click();
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('lists the default lines and has no complementary (sidebar) landmark', () => {
    setup();
    expect(lineBtn(/^Line: Application pool → General Scientists/)).toBeInTheDocument();
    expect(lineBtn(/^Line: General Scientists · Reviewed → Relevant Experts/)).toBeInTheDocument();
    expect(lineBtn(/^Line: Relevant Experts · Reviewed → Funded/)).toBeInTheDocument();
    expect(screen.queryByRole('complementary')).toBeNull();
  });
});

describe('adding and removing blocks', () => {
  it('adds a block from the palette and removes it again, clearing its settings panel', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Add General Scientists' }));
    expect(group('General Scientists 2')).toBeInTheDocument();
    await user.click(within(group('General Scientists 2')).getByRole('button', { name: 'General Scientists 2 settings' }));
    const panel = screen.getByRole('dialog', { name: 'Block settings' });
    await user.click(within(panel).getByRole('button', { name: 'Remove block' }));
    expect(screen.queryByRole('group', { name: 'General Scientists 2' })).toBeNull();
    expect(screen.queryByRole('dialog', { name: 'Block settings' })).toBeNull();
  });

  it('still renders with many blocks (add 8)', async () => {
    const { user } = setup();
    for (let i = 0; i < 8; i++) await user.click(screen.getByRole('button', { name: 'Add General Scientists' }));
    expect(group('General Scientists 9')).toBeInTheDocument();
    expect(group('Funded')).toBeInTheDocument();
  });

  it('warns about a new block with no incoming line, and refuses to save it', async () => {
    const { user, onSave } = setup();
    await user.click(screen.getByRole('button', { name: 'Add Relevant Experts' }));
    expect(within(group('Relevant Experts 2')).getByText(/has no line/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save scheme' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/has no incoming line/);
    expect(screen.queryByRole('dialog', { name: 'Forecast' })).toBeNull();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('shows blockWarnings text on the block', () => {
    const scheme = warningScheme();
    setup(scheme);
    const w = blockWarnings(scheme).r1[0];
    expect(w).toBeTruthy();
    expect(within(group('General Scientists')).getByText(w)).toBeInTheDocument();
  });
});

describe('block settings', () => {
  it('has one slider, the quality bar, and says what raising it costs', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'General Scientists settings' }));
    const panel = screen.getByRole('dialog', { name: 'Block settings' });
    expect(within(panel).getAllByRole('slider')).toHaveLength(1);
    const bar = within(panel).getByRole('slider', { name: 'Quality bar' }) as HTMLInputElement;
    expect(Number(bar.value)).toBeCloseTo(schemeConfig.defaults.bar);
    expect(bar).toHaveAccessibleDescription(/good work gets missed/i);
    fireEvent.change(bar, { target: { value: '0.8' } });
    expect(Number(bar.value)).toBeCloseTo(0.8);
  });

  it('shows the tooltip only for Underrepresented types', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'General Scientists settings' }));
    expect(within(screen.getByRole('dialog', { name: 'Block settings' })).queryByText(/fewer of them to recruit/)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Add Underrepresented Relevant Experts' }));
    await user.click(screen.getByRole('button', { name: 'Underrepresented Relevant Experts settings' }));
    expect(within(screen.getByRole('dialog', { name: 'Block settings' })).getByText(/fewer of them to recruit/)).toBeVisible();
  });

  it('changes the block type through the select', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'General Scientists settings' }));
    const panel = screen.getByRole('dialog', { name: 'Block settings' });
    await user.selectOptions(within(panel).getByLabelText('Block type'), 'Underrepresented General Scientists');
    expect(screen.getByRole('group', { name: 'Underrepresented General Scientists' })).toBeInTheDocument();
  });
});

describe('connecting and lines', () => {
  it('connects a port to a target chosen from the list', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Connect from Relevant Experts · Turned down' }));
    // Only valid targets are offered: nothing leftward.
    expect(screen.queryByRole('button', { name: 'Connect to General Scientists' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Connect to Funded' }));
    expect(lineBtn(/^Line: Relevant Experts · Turned down → Funded/)).toBeInTheDocument();
  });

  it('connects from the pool and from a new block', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Add General Scientists' }));
    await user.click(screen.getByRole('button', { name: 'Connect from Application pool' }));
    await user.click(screen.getByRole('button', { name: 'Connect to General Scientists 2' }));
    expect(lineBtn(/^Line: Application pool → General Scientists 2/)).toBeInTheDocument();
  });

  it('draws a Try-again line from Turned down to the pool, labelled "next year"', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Connect from Relevant Experts · Turned down' }));
    await user.click(screen.getByRole('button', { name: 'Connect to Application pool' }));
    const btn = lineBtn(/^Line: Relevant Experts · Turned down → Application pool/);
    expect(btn).toBeInTheDocument();
    expect(screen.getAllByText(/next year/i).length).toBeGreaterThan(0);
  });

  it('sizes a line with Few / Some / Many and says what each trades', async () => {
    const { user } = setup();
    expect(lineBtn(/^Line: General Scientists · Reviewed → Relevant Experts/)).toHaveTextContent('Best · Some');
    await user.click(lineBtn(/^Line: General Scientists · Reviewed → Relevant Experts/));
    const panel = screen.getByRole('dialog', { name: 'Line settings' });
    const sizes = within(panel).getByRole('group', { name: 'How many' });
    expect(within(sizes).getAllByRole('radio')).toHaveLength(3);
    expect(within(sizes).getByRole('radio', { name: 'Some' })).toBeChecked();
    await user.click(within(sizes).getByRole('radio', { name: 'Few' }));
    expect(within(sizes).getByRole('radio', { name: 'Few' })).toBeChecked();
    expect(panel).toHaveTextContent(/mistakes and biases nearly settle/);
    await user.click(within(sizes).getByRole('radio', { name: 'Many' }));
    expect(panel).toHaveTextContent(/rescue work this block underrated/);
    expect(lineBtn(/^Line: General Scientists · Reviewed → Relevant Experts/)).toHaveTextContent('Best · Many');
  });

  it('changes a line kind when valid and refuses an invalid kind', async () => {
    const { user } = setup();
    await user.click(lineBtn(/^Line: General Scientists · Reviewed → Relevant Experts/));
    const panel = screen.getByRole('dialog', { name: 'Line settings' });
    const select = within(panel).getByLabelText('Line type') as HTMLSelectElement;
    await user.selectOptions(select, 'Lottery');
    expect(select).toHaveDisplayValue('Lottery');
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['Best', 'Lottery', 'Everyone', 'Try again next year']);
    expect(within(select).getByRole('option', { name: 'Try again next year' })).toBeDisabled();
  });

  it('says who picks first only when lines share an output', async () => {
    const { user } = setup(fanOutScheme());
    await user.click(lineBtn(/^Line: General Scientists · Reviewed → Funded/));
    const panel = () => screen.getByRole('dialog', { name: 'Line settings' });
    expect(panel()).toHaveTextContent(/Best picks first/);
    expect(within(panel()).queryByLabelText('Claim order')).toBeNull();
    await user.click(lineBtn(/^Line: Relevant Experts · Reviewed → Funded/));
    expect(panel()).not.toHaveTextContent(/picks first/);
  });

  it('deletes a line', async () => {
    const { user } = setup();
    await user.click(lineBtn(/^Line: Relevant Experts · Reviewed → Funded/));
    await user.click(within(screen.getByRole('dialog', { name: 'Line settings' })).getByRole('button', { name: 'Delete line' }));
    expect(screen.queryByRole('button', { name: /^Line: Relevant Experts · Reviewed → Funded/ })).toBeNull();
  });
});

describe('grant slots', () => {
  it('changes the number of slots on the Funded block', async () => {
    const { user } = setup();
    const funded = group('Funded');
    expect(funded).toHaveTextContent(/8/);
    await user.click(within(funded).getByRole('button', { name: 'Increase grant slots' }));
    expect(funded).toHaveTextContent(/9/);
    await user.click(within(funded).getByRole('button', { name: 'Decrease grant slots' }));
    await user.click(within(funded).getByRole('button', { name: 'Decrease grant slots' }));
    expect(funded).toHaveTextContent(/7/);
  });
});

describe('saving', () => {
  it('shows validation errors and no dialog when the draft is invalid', async () => {
    const { user, onSave } = setup(noLinesScheme());
    await user.click(screen.getByRole('button', { name: 'Save scheme' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/no path|no incoming line/);
    expect(screen.queryByRole('dialog', { name: 'Forecast' })).toBeNull();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('opens a well-formed forecast dialog; Keep editing and Escape close it without saving', async () => {
    const { user, onSave } = setup();
    await user.click(within(group('Funded')).getByRole('button', { name: 'Increase grant slots' }));
    await user.click(screen.getByRole('button', { name: 'Save scheme' }));
    const dialog = await screen.findByRole('dialog', { name: 'Forecast' });
    expect(dialog.contains(document.activeElement)).toBe(true);
    for (const row of ['Speed', 'Cost', 'Quality', 'Diversity', 'Proposals in limbo']) {
      const r = within(dialog).getByRole('row', { name: new RegExp(row) });
      expect(within(r).getAllByRole('cell')).toHaveLength(2);
    }
    expect(within(dialog).getByText(/Budget left after this year/)).toBeInTheDocument();
    expect(within(dialog).getAllByRole('button').map((b) => b.textContent)).toEqual(['Keep editing', 'Confirm and return to hub']);
    // Nothing but buttons after the table.
    const table = within(dialog).getByRole('table');
    const after = [...dialog.querySelectorAll('p, li, span, div')].filter(
      (el) => table.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING && !el.contains(table) && !el.querySelector('button') && !el.closest('button') && el.textContent?.trim(),
    );
    expect(after).toHaveLength(0);

    await user.click(within(dialog).getByRole('button', { name: 'Keep editing' }));
    expect(screen.queryByRole('dialog', { name: 'Forecast' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Save scheme' }));
    await screen.findByRole('dialog', { name: 'Forecast' });
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Forecast' })).toBeNull();
    expect(onSave).not.toHaveBeenCalled();
  }, 20_000);

  it('Confirm calls onSave with the edited, valid scheme', async () => {
    const { user, onSave } = setup();
    await user.click(lineBtn(/^Line: General Scientists · Reviewed → Relevant Experts/));
    await user.click(within(screen.getByRole('dialog', { name: 'Line settings' })).getByRole('radio', { name: 'Many' }));
    await user.click(screen.getByRole('button', { name: 'Save scheme' }));
    const dialog = await screen.findByRole('dialog', { name: 'Forecast' });
    await user.click(within(dialog).getByRole('button', { name: 'Confirm and return to hub' }));
    expect(onSave).toHaveBeenCalledTimes(1);
    const saved = onSave.mock.calls[0][0] as Scheme;
    expect(validateScheme(saved).ok).toBe(true);
    expect(saved.lines.find((l) => l.from === 'r1' && l.to === 'r2')?.size).toBe('many');
  }, 20_000);

  it('saving without changes works and shows now == after', async () => {
    const { user, onSave } = setup();
    await user.click(screen.getByRole('button', { name: 'Save scheme' }));
    const dialog = await screen.findByRole('dialog', { name: 'Forecast' });
    for (const row of ['Speed', 'Cost', 'Quality', 'Diversity']) {
      const [now, after] = within(within(dialog).getByRole('row', { name: new RegExp(row) })).getAllByRole('cell');
      expect(now.textContent).toBe(after.textContent);
    }
    await user.click(within(dialog).getByRole('button', { name: 'Confirm and return to hub' }));
    expect(onSave).toHaveBeenCalledTimes(1);
  }, 20_000);

  it('disables Confirm and says why when the scheme is over budget', async () => {
    const { user, onSave } = setup(defaultScheme(), 500);
    await user.click(screen.getByRole('button', { name: 'Save scheme' }));
    const dialog = await screen.findByRole('dialog', { name: 'Forecast' });
    const confirm = within(dialog).getByRole('button', { name: 'Confirm and return to hub' });
    expect(confirm).toBeDisabled();
    expect(dialog).toHaveTextContent(/afford/i);
    await user.click(confirm);
    expect(onSave).not.toHaveBeenCalled();
  }, 20_000);
});
