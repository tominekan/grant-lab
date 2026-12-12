// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SchemeEditor } from '../../../src/screens/scheme/SchemeEditor';
import { schemeConfig } from '../../../src/sim/config';
import type { Scheme } from '../../../src/sim/types';
import { BUDGET, YEAR, defaultScheme, resubmitScheme, schemeWorld, wideScheme } from '../fixtures/scheme';

function setup(scheme: Scheme = defaultScheme(), budget = BUDGET) {
  const onSave = vi.fn();
  const onBack = vi.fn();
  const user = userEvent.setup();
  render(<SchemeEditor scheme={scheme} world={schemeWorld()} budget={budget} year={YEAR} onSave={onSave} onBack={onBack} />);
  return { user, onSave, onBack };
}
const group = (name: string) => screen.getByRole('group', { name });
const lineBtn = (re: RegExp) => screen.getByRole('button', { name: re });
const { minGrantSlots, maxGrantSlots } = schemeConfig.editor;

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
    expect(lineBtn(/^Line: Relevant Experts · Reviewed → Funded/)).toBeInTheDocument();
  });

  it('closes the settings of a line that disappears when its block is removed', async () => {
    const { user } = setup();
    await user.click(lineBtn(/^Line: General Scientists · Reviewed → Relevant Experts/));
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
  it('opens beside the palette, off the board, and leaves the palette in reach', async () => {
    const { user } = setup();
    const side = document.querySelector('.se-side') as HTMLElement;
    await user.click(screen.getByRole('button', { name: 'General Scientists settings' }));
    expect(side).toContainElement(screen.getByRole('dialog', { name: 'Block settings' }));
    await user.click(lineBtn(/^Line: General Scientists · Reviewed → Relevant Experts/));
    expect(side).toContainElement(screen.getByRole('dialog', { name: 'Line settings' }));
    await user.click(screen.getByRole('button', { name: 'Connect from Relevant Experts · Turned down' }));
    expect(side).toContainElement(screen.getByRole('group', { name: /^Connect panel/ }));
    // Adding a block works while a panel is open.
    await user.click(within(side).getByRole('button', { name: 'Add General Population' }));
    expect(side).toContainElement(screen.getByRole('dialog', { name: 'Block settings' }));
    expect(within(side).getByRole('button', { name: 'Add General Population' })).toBeInTheDocument();
  });

  it('keeps the block panel open and relabels it when the type changes', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'General Scientists settings' }));
    const panel = screen.getByRole('dialog', { name: 'Block settings' });
    await user.selectOptions(within(panel).getByLabelText('Block type'), 'Underrepresented Relevant Experts');
    expect(screen.getByRole('dialog', { name: 'Block settings' })).toBe(panel);
    expect(panel).toHaveTextContent('Underrepresented Relevant Experts');
    expect(within(panel).getByText(/fewer of them to recruit/)).toBeInTheDocument();
  });

  it('never frames Underrepresented blocks as a burden', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Add Underrepresented General Scientists' }));
    const tip = within(screen.getByRole('dialog', { name: 'Block settings' })).getByText(/just as accurate/);
    expect(tip.textContent).not.toMatch(/burden|problem|penalt/i);
  });

  const sizes = () => screen.queryByRole('group', { name: 'How many' });

  it('hides the sizes for Everyone and shows them again for Best', async () => {
    const { user } = setup();
    await user.click(lineBtn(/^Line: General Scientists · Reviewed → Relevant Experts/));
    const kind = screen.getByLabelText('Line type');
    expect(sizes()).toBeInTheDocument();
    await user.selectOptions(kind, 'Everyone');
    expect(sizes()).toBeNull();
    await user.selectOptions(kind, 'Best');
    expect(sizes()).toBeInTheDocument();
  });

  it('a line into Funded has no size and points to the grant slots', async () => {
    const { user } = setup();
    const btn = lineBtn(/^Line: Relevant Experts · Reviewed → Funded/);
    expect(btn).toHaveTextContent(/^Best$/);
    await user.click(btn);
    const panel = screen.getByRole('dialog', { name: 'Line settings' });
    expect(sizes()).toBeNull();
    expect(panel).toHaveTextContent(/top scores get the grants.*Funded block/);
    await user.selectOptions(screen.getByLabelText('Line type'), 'Lottery');
    expect(panel).toHaveTextContent(/random draw gives out the grants/);
  });

  it('a try-again line has nothing to size', async () => {
    const { user } = setup(resubmitScheme());
    await user.click(lineBtn(/^Line: Relevant Experts · Turned down → Application pool/));
    expect(screen.getByRole('dialog', { name: 'Line settings' })).toBeInTheDocument();
    expect(sizes()).toBeNull();
    expect(screen.queryByLabelText('Who tries again')).toBeNull();
  });

  it('a lottery out of the pool talks about reading applications, and arrow keys change its size', async () => {
    const { user } = setup();
    await user.click(lineBtn(/^Line: Application pool → General Scientists/));
    expect(screen.getByRole('dialog', { name: 'Line settings' })).toHaveTextContent(/never read/);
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

  it('Escape closes the line and block panels', async () => {
    const { user } = setup();
    await user.click(lineBtn(/^Line: General Scientists · Reviewed → Relevant Experts/));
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
    // From Turned down of the last block the legal targets are Funded and the pool; use both and none remain.
    const { user } = setup();
    const port = screen.getByRole('button', { name: 'Connect from Relevant Experts · Turned down' });
    await user.click(port);
    await user.click(screen.getByRole('button', { name: 'Connect to Funded' }));
    await user.click(port);
    await user.click(screen.getByRole('button', { name: 'Connect to Application pool' }));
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

    await user.click(lineBtn(/^Line: General Scientists · Reviewed → Relevant Experts/));
    await user.click(within(screen.getByRole('dialog', { name: 'Line settings' })).getByRole('radio', { name: 'Many' }));
    await user.click(screen.getByRole('button', { name: 'Save scheme' }));
    dlg = await screen.findByRole('dialog', { name: 'Forecast' });
    expect(cell(dlg, 'Cost') !== before.cost || cell(dlg, 'Quality') !== before.q).toBe(true);
    const text = dlg.textContent ?? '';
    expect(text).not.toMatch(/NaN|undefined|Infinity/);
    expect(cell(dlg, 'Cost')).toMatch(/^−?\$\d+(\.\d)?k$/);
    expect(cell(dlg, 'Quality')).toMatch(/^\d+\.\d \/ 10$/);
    expect(cell(dlg, 'Diversity')).toMatch(/^\d+\.\d \/ 10$/);
    expect(cell(dlg, 'Proposals in limbo')).toMatch(/^\d+$/);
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
        <SchemeEditor scheme={defaultScheme()} world={schemeWorld()} budget={BUDGET} year={YEAR} onSave={() => {}} onBack={() => {}} />,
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
    expect(within(group('Application pool')).getByText(`About ${schemeConfig.proposals.basePerYear} new applications each year`)).toBeInTheDocument();
  });
});
