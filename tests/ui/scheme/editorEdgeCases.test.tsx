// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SchemeEditor } from '../../../src/screens/scheme/SchemeEditor';
import { schemeConfig } from '../../../src/sim/config';
import type { Scheme } from '../../../src/sim/types';
import { BUDGET, defaultScheme, fanOutScheme, schemeWorld, wideScheme } from '../fixtures/scheme';

function setup(scheme: Scheme = defaultScheme(), budget = BUDGET) {
  const onSave = vi.fn();
  const onBack = vi.fn();
  const user = userEvent.setup();
  const { unmount } = render(<SchemeEditor scheme={scheme} world={schemeWorld()} budget={budget} onSave={onSave} onBack={onBack} />);
  return { user, onSave, onBack, unmount };
}
const group = (name: string) => screen.getByRole('group', { name });
const lineBtn = (re: RegExp) => screen.getByRole('button', { name: re });
const { minGrantSlots, maxGrantSlots } = schemeConfig.editor;

describe('adding blocks', () => {
  it('never draws a line past a new column before that column has been measured', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Add General Population' }));
    expect(error).not.toHaveBeenCalled();
    expect(lineBtn(/^Line: Relevant Experts · Passed → Funded/)).toBeInTheDocument();
    error.mockRestore();
  });
});

describe('removing blocks', () => {
  it('removing a middle block drops its lines, compacts columns and clears the panel', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'General Scientists settings' }));
    await user.click(screen.getByRole('button', { name: 'Remove block' }));
    expect(screen.queryByRole('group', { name: 'General Scientists' })).toBeNull();
    expect(screen.queryByRole('dialog', { name: 'Block settings' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Line: Application pool/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Line: General Scientists/ })).toBeNull();
    // Relevant Experts is now in the only column.
    const board = document.querySelector('.se-board') as HTMLElement;
    expect(within(board).getByText('Column 1')).toBeInTheDocument();
    expect(within(board).queryByText('Column 2')).toBeNull();
    expect(lineBtn(/^Line: Relevant Experts · Passed → Funded/)).toBeInTheDocument();
  });

  it('closes the settings of a line that disappears when its block is removed', async () => {
    const { user } = setup();
    await user.click(lineBtn(/^Line: General Scientists · Passed → Relevant Experts/));
    expect(screen.getByRole('dialog', { name: 'Line settings' })).toBeInTheDocument();
    // Remove the target block through its own panel.
    await user.click(screen.getByRole('button', { name: 'Relevant Experts settings' }));
    await user.click(screen.getByRole('button', { name: 'Remove block' }));
    expect(screen.queryByRole('dialog', { name: 'Line settings' })).toBeNull();
    expect(screen.queryByRole('dialog', { name: 'Block settings' })).toBeNull();
  });

  it('returns focus somewhere sensible after the removed block closes its panel', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'General Scientists settings' }));
    await user.click(screen.getByRole('button', { name: 'Remove block' }));
    expect(document.activeElement).not.toBe(document.body);
  });
});

describe('settings panels', () => {
  it('opens over the board, not in the sidebar, and leaves the palette in reach', async () => {
    const { user } = setup();
    const canvas = document.querySelector('.se-canvas') as HTMLElement;
    await user.click(screen.getByRole('button', { name: 'General Scientists settings' }));
    expect(canvas).toContainElement(screen.getByRole('dialog', { name: 'Block settings' }));
    await user.click(lineBtn(/^Line: General Scientists · Passed → Relevant Experts/));
    expect(canvas).toContainElement(screen.getByRole('dialog', { name: 'Line settings' }));
    await user.click(screen.getByRole('button', { name: 'Connect from Relevant Experts · Turned down' }));
    expect(canvas).toContainElement(screen.getByRole('group', { name: /^Connect panel/ }));
    // Adding a block works while a panel is open.
    await user.click(screen.getByRole('button', { name: 'Add General Population' }));
    expect(canvas).toContainElement(screen.getByRole('dialog', { name: 'Block settings' }));
    expect(screen.getByRole('button', { name: 'Add General Population' })).toBeInTheDocument();
  });

  it('keeps the block panel open and relabels it when the type changes', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'General Scientists settings' }));
    const panel = screen.getByRole('dialog', { name: 'Block settings' });
    await user.selectOptions(within(panel).getByLabelText('Block type'), 'Underrepresented Relevant Experts');
    expect(screen.getByRole('dialog', { name: 'Block settings' })).toBe(panel);
    expect(panel).toHaveTextContent('Underrepresented Relevant Experts');
  });

  const sizes = () => screen.queryByRole('group', { name: 'How many' });

  it('hides the sizes for Everyone and shows them again for Best', async () => {
    const { user } = setup();
    await user.click(lineBtn(/^Line: General Scientists · Passed → Relevant Experts/));
    const kind = screen.getByLabelText('Line type');
    expect(sizes()).toBeInTheDocument();
    await user.selectOptions(kind, 'Everyone');
    expect(sizes()).toBeNull();
    await user.selectOptions(kind, 'Best');
    expect(sizes()).toBeInTheDocument();
  });

  it('a line into Funded has no size', async () => {
    const { user } = setup();
    const btn = lineBtn(/^Line: Relevant Experts · Passed → Funded/);
    expect(btn).toHaveTextContent(/^Best$/);
    await user.click(btn);
    expect(sizes()).toBeNull();
    await user.selectOptions(screen.getByLabelText('Line type'), 'Lottery');
    expect(sizes()).toBeNull();
  });

  it('arrow keys change the size of a lottery out of the pool', async () => {
    const { user } = setup();
    await user.click(lineBtn(/^Line: Application pool → General Scientists/));
    screen.getByRole('radio', { name: 'Some' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Many' })).toBeChecked();
    expect(lineBtn(/^Line: Application pool → General Scientists/)).toHaveTextContent('Lottery · Many');
  });

  it('shows slider values as text', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'General Scientists settings' }));
    const panel = screen.getByRole('dialog', { name: 'Block settings' });
    expect(within(panel).getByLabelText('Quality bar')).toHaveAttribute('aria-valuetext', '0.60');
    expect(panel).toHaveTextContent('0.60');
  });

  it('has panel headings, and moves focus into the panel then back to the trigger', async () => {
    const { user } = setup();
    const gear = screen.getByRole('button', { name: 'General Scientists settings' });
    await user.click(gear);
    const panel = screen.getByRole('dialog', { name: 'Block settings' });
    expect(within(panel).getByRole('heading', { name: 'Block settings' })).toBeInTheDocument();
    expect(panel.contains(document.activeElement)).toBe(true);
    await user.click(within(panel).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog', { name: 'Block settings' })).toBeNull();
    expect(document.activeElement).toBe(gear);
  });

  it('block settings have a type and a quality bar, and no column', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'General Scientists settings' }));
    const panel = within(screen.getByRole('dialog', { name: 'Block settings' }));
    expect(panel.getAllByRole('combobox')).toEqual([panel.getByLabelText('Block type')]);
    expect(panel.getByRole('slider', { name: 'Quality bar' })).toBeInTheDocument();
  });

  it('says Everyone lines split what is left, only when two of them share an output', async () => {
    const lone = setup(fanOutScheme());
    await lone.user.click(lineBtn(/^Line: General Scientists · Passed → Funded/));
    expect(screen.getByText(/Each proposal can only follow one line/)).not.toHaveTextContent(/split/);
    lone.unmount();

    const s = fanOutScheme();
    const { user } = setup({ ...s, lines: s.lines.map((l) => (l.to === 'r2' ? { ...l, kind: 'everyone' } : l)) });
    await user.click(lineBtn(/^Line: General Scientists · Passed → Funded/));
    expect(screen.getByText(/Each proposal can only follow one line/)).toHaveTextContent(/Everyone lines split what’s left evenly/);
  });

  it('Escape closes the line and block panels', async () => {
    const { user } = setup();
    await user.click(lineBtn(/^Line: General Scientists · Passed → Relevant Experts/));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Line settings' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'General Scientists settings' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Block settings' })).toBeNull();
  });
});

describe('connect list', () => {
  it('Escape closes the connect list and focus returns to the port', async () => {
    const { user } = setup();
    const port = screen.getByRole('button', { name: 'Connect from Relevant Experts · Turned down' });
    await user.click(port);
    expect(screen.getByRole('group', { name: /Connect panel/ })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('group', { name: /Connect panel/ })).toBeNull();
    expect(document.activeElement).toBe(port);
  });

  it('says so when there is nothing to connect to', async () => {
    // From Turned down of the last block Funded is the only legal target; use it and none remain.
    const { user } = setup();
    const port = screen.getByRole('button', { name: 'Connect from Relevant Experts · Turned down' });
    await user.click(port);
    await user.click(screen.getByRole('button', { name: 'Connect to Funded' }));
    await user.click(port);
    expect(screen.getByRole('group', { name: /Connect panel/ })).toHaveTextContent(/No valid targets/);
    expect(screen.queryAllByRole('button', { name: /^Connect to / })).toHaveLength(0);
  });
});

describe('grant slots bounds', () => {
  it('stops at the minimum and maximum', async () => {
    const lo = setup({ ...defaultScheme(), grantSlots: minGrantSlots });
    const funded = group('Funded');
    expect(within(funded).getByRole('button', { name: 'Decrease grant slots' })).toBeDisabled();
    expect(funded).toHaveTextContent(/1\s+slot\b/);
    expect(lo.user).toBeTruthy();
  });

  it('disables + at the maximum', () => {
    setup({ ...defaultScheme(), grantSlots: maxGrantSlots });
    expect(within(group('Funded')).getByRole('button', { name: 'Increase grant slots' })).toBeDisabled();
    expect(within(group('Funded')).getByRole('button', { name: 'Decrease grant slots' })).toBeEnabled();
  });
});

describe('leaving with unsaved changes', () => {
  it('goes straight back when nothing changed', async () => {
    const { user, onBack } = setup();
    await user.click(screen.getByRole('button', { name: 'Back to hub' }));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('asks before discarding; Keep editing stays, Discard leaves', async () => {
    const { user, onBack } = setup();
    await user.click(within(group('Funded')).getByRole('button', { name: 'Increase grant slots' }));
    await user.click(screen.getByRole('button', { name: 'Back to hub' }));
    const dlg = screen.getByRole('alertdialog', { name: /Discard changes/ });
    expect(dlg).toHaveAttribute('aria-modal', 'true');
    expect(dlg.contains(document.activeElement)).toBe(true);
    expect(onBack).not.toHaveBeenCalled();
    await user.click(within(dlg).getByRole('button', { name: 'Keep editing' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(onBack).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Back to hub' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Back to hub' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Discard' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('an edit undone by hand is not unsaved', async () => {
    const { user, onBack } = setup();
    const funded = group('Funded');
    await user.click(within(funded).getByRole('button', { name: 'Increase grant slots' }));
    await user.click(within(funded).getByRole('button', { name: 'Decrease grant slots' }));
    await user.click(screen.getByRole('button', { name: 'Back to hub' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe('forecast', () => {
  it('Save, Keep editing, edit, Save again shows the updated forecast without NaN', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Save scheme' }));
    let dlg = await screen.findByRole('dialog', { name: 'Forecast' });
    const cell = (d: HTMLElement, row: string) => within(within(d).getByRole('row', { name: new RegExp(row) })).getAllByRole('cell')[1]!.textContent;
    const before = { cost: cell(dlg, 'Cost'), q: cell(dlg, 'Quality') };
    await user.click(within(dlg).getByRole('button', { name: 'Keep editing' }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Save scheme' }));

    await user.click(lineBtn(/^Line: Application pool → General Scientists/));
    await user.click(within(screen.getByRole('dialog', { name: 'Line settings' })).getByRole('radio', { name: 'Many' }));
    await user.click(screen.getByRole('button', { name: 'Save scheme' }));
    dlg = await screen.findByRole('dialog', { name: 'Forecast' });
    expect(cell(dlg, 'Cost') !== before.cost || cell(dlg, 'Quality') !== before.q).toBe(true);
    const text = dlg.textContent ?? '';
    expect(text).not.toMatch(/NaN|undefined|Infinity/);
    expect(cell(dlg, 'Cost')).toMatch(/^−?\$\d+(\.\d)?k$/);
    expect(cell(dlg, 'Quality')).toMatch(/^\d+\.\d \/ 10$/);
    expect(cell(dlg, 'Diversity')).toMatch(/^\d+\.\d \/ 10$/);
    expect(dlg).toHaveAttribute('aria-modal', 'true');
    expect(dlg).toHaveAccessibleName('Forecast');
  }, 30_000);
});

describe('document structure and scale', () => {
  it('has exactly one h1 and no sidebar', () => {
    setup();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.queryByRole('complementary')).toBeNull();
  });

  it('palette offers only the five reviewer blocks', () => {
    setup();
    const palette = screen.getByRole('group', { name: 'Add to scheme' });
    expect(within(palette).getAllByRole('button')).toHaveLength(Object.keys(schemeConfig.blocks).length);
    expect(Object.keys(schemeConfig.blocks)).toHaveLength(5);
  });

  it('every button has an accessible name', () => {
    setup(wideScheme());
    for (const b of screen.getAllByRole('button')) expect(b).toHaveAccessibleName();
  });

  it('renders 10 blocks over 6 columns inside a scrollable board', () => {
    setup(wideScheme());
    const board = document.querySelector('.se-board') as HTMLElement;
    for (let i = 1; i <= 6; i++) expect(within(board).getByText(`Column ${i}`)).toBeInTheDocument();
    expect(board.querySelectorAll('[data-block]')).toHaveLength(12);
    expect(board.querySelector('.se-board__inner')).toBeTruthy();
  });

  it('unmounting cleans up the ResizeObserver', () => {
    const disconnect = vi.fn();
    class RO {
      observe() {}
      unobserve() {}
      disconnect = disconnect;
    }
    vi.stubGlobal('ResizeObserver', RO);
    try {
      const { unmount } = render(
        <SchemeEditor scheme={defaultScheme()} world={schemeWorld()} budget={BUDGET} onSave={() => {}} onBack={() => {}} />,
      );
      unmount();
      expect(disconnect).toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('application pool', () => {
  it('says how many applications arrive each year, from config', () => {
    setup();
    expect(within(group('Application pool')).getByText(`About ${schemeConfig.proposals.basePerYear} a year`)).toBeInTheDocument();
  });
});
