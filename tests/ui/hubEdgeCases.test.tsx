// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Hub } from '../../src/screens/Hub';
import { Title } from '../../src/screens/Title';
import { MissionSelect } from '../../src/screens/MissionSelect';
import { HowTo } from '../../src/screens/HowTo';
import { Reviewers } from '../../src/screens/Reviewers';
import { IdeaCollection } from '../../src/screens/IdeaCollection';
import { Newsroom } from '../../src/screens/Newsroom';
import type { HubView, IdeaCardView, NewsItem } from '../../src/game/views';
import { hasEmoji, hubView, ideaViews, missionViews, newsItems, reviewerTypeViews } from './fixtures/hub';

function setup(over: Partial<HubView> = {}) {
  const props = { onNext: vi.fn(), onOpen: vi.fn(), onRestart: vi.fn() };
  const utils = render(<Hub view={hubView(over)} {...props} />);
  return { ...props, ...utils };
}
const menuButton = () => screen.getByRole('button', { name: 'Menu' });

describe('Hub numbers at the extremes', () => {
  it('year 1 has no last-year panel and one current pip', () => {
    const { container } = setup({ year: 1, lastYearSummary: null });
    expect(screen.queryByText(/last year/i)).toBeNull();
    expect(container.querySelectorAll('.year-pip--now')).toHaveLength(1);
    expect(container.querySelectorAll('.year-pip--done')).toHaveLength(0);
    expect(container.querySelectorAll('.year-pip')).toHaveLength(10);
  });

  it('year 10 fills nine done pips and one current', () => {
    const { container } = setup({ year: 10 });
    expect(screen.getByText(/year 10 of 10/i)).toBeInTheDocument();
    expect(container.querySelectorAll('.year-pip--done')).toHaveLength(9);
    expect(container.querySelectorAll('.year-pip--now')).toHaveLength(1);
  });

  it.each([
    [0, 0],
    [100, 100],
    [-5, 0],
    [140, 100],
    [72.6, 73],
  ])('trust %s shows as %s with a readable value', (input, shown) => {
    setup({ publicTrust: input });
    const meter = screen.getByRole('meter', { name: /public trust/i });
    expect(meter).toHaveAttribute('aria-valuenow', String(shown));
    expect(meter).toHaveAttribute('aria-valuetext', `${shown} out of 100`);
  });

  it('survives a non-finite trust value', () => {
    setup({ publicTrust: Number.NaN });
    expect(screen.getByRole('meter', { name: /public trust/i })).toHaveAttribute('aria-valuenow', '0');
  });

  it('budget of 0 and negative budget say there is none left', () => {
    const { unmount } = setup({ budget: 0, schemeYearlyCost: 0 });
    expect(screen.getByRole('img', { name: 'No budget left.' })).toBeInTheDocument();
    unmount();
    setup({ budget: -2000, schemeYearlyCost: 4000 });
    expect(screen.getByText('−$2k')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'No budget left.' })).toBeInTheDocument();
  });

  it('formats $100k and up', () => {
    setup({ budget: 120000, schemeYearlyCost: 0 });
    expect(screen.getByText('$120k')).toBeInTheDocument();
  });

  it('never lets the used part of the budget bar pass 100%', () => {
    const { container } = setup({ budget: 10000, schemeYearlyCost: 25000 });
    const used = container.querySelector<HTMLElement>('.bar__used')!;
    expect(used.style.width).toBe('100%');
    expect(container.querySelector('.bar--over')).not.toBeNull();
    expect(screen.getByRole('img', { name: /costs \$25k a year, more than the \$10k/i })).toBeInTheDocument();
  });

  it('a scheme that costs exactly the budget is not flagged as over', () => {
    const { container } = setup({ budget: 10000, schemeYearlyCost: 10000 });
    expect(container.querySelector('.bar--over')).toBeNull();
    expect(container.querySelector<HTMLElement>('.bar__used')!.style.width).toBe('100%');
  });

  it('a free scheme leaves the bar empty', () => {
    const { container } = setup({ budget: 10000, schemeYearlyCost: 0 });
    expect(container.querySelector<HTMLElement>('.bar__used')!.style.width).toBe('0%');
    expect(container.querySelector('.bar__rest')).toBeNull();
    expect(screen.getByRole('img', { name: /leaving \$10k/ })).toBeInTheDocument();
  });

  it('a negative cost is treated as zero', () => {
    const { container } = setup({ budget: 10000, schemeYearlyCost: -500 });
    expect(container.querySelector<HTMLElement>('.bar__used')!.style.width).toBe('0%');
  });

  it('shows the limbo cell for a backlog of 1 but not 0', () => {
    const { unmount } = setup({ backlog: 1 });
    expect(screen.getByText('In limbo')).toBeInTheDocument();
    unmount();
    setup({ backlog: 0 });
    expect(screen.queryByText('In limbo')).toBeNull();
  });

  it('shows 0 of 14 and 14 of 14 ideas', () => {
    const { container, unmount } = setup({ ideasFound: 0, ideasTotal: 14 });
    expect(container.textContent).toMatch(/0\s*\/\s*14/);
    expect(screen.getByText('0 of 14 found')).toBeInTheDocument();
    unmount();
    const full = setup({ ideasFound: 14, ideasTotal: 14 });
    expect(full.container.textContent).toMatch(/14\s*\/\s*14/);
  });

  it('copes with a very long mission title and teaser', () => {
    const long = 'Z'.repeat(200);
    const mission = { ...missionViews()[0], title: long };
    const upNext = 'A very long teaser '.repeat(30);
    setup({ mission, upNext });
    expect(screen.getByText(`Mission · ${long}`)).toBeInTheDocument();
    expect(screen.getByText(upNext.trim())).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /next/i })).toBeInTheDocument();
  });

  it('works without a mission', () => {
    setup({ mission: null });
    expect(screen.queryByText(/mission ·/i)).toBeNull();
  });

  it('uses singular wording for one reviewer block and handles zero', () => {
    const { unmount } = setup({ reviewerBlocks: 1 });
    expect(screen.getByText(/1 block in your scheme/)).toBeInTheDocument();
    unmount();
    setup({ reviewerBlocks: 0, schemeYearlyCost: 0 });
    expect(screen.getByText(/0 blocks in your scheme/)).toBeInTheDocument();
  });
});

describe('Hub menu and restart dialog', () => {
  it('menu button exposes expanded state and controls', async () => {
    setup();
    const btn = menuButton();
    expect(btn).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(btn);
    expect(btn).toHaveAttribute('aria-expanded', 'true');
    const id = btn.getAttribute('aria-controls')!;
    expect(document.getElementById(id)).not.toBeNull();
  });

  it('clicking the menu twice closes it', async () => {
    setup();
    await userEvent.click(menuButton());
    await userEvent.click(menuButton());
    expect(screen.queryByRole('button', { name: 'Restart game' })).toBeNull();
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
  });

  it('Escape closes the menu and returns focus to its button', async () => {
    setup();
    await userEvent.click(menuButton());
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: 'Restart game' })).toBeNull();
    expect(menuButton()).toHaveFocus();
  });

  it('clicking elsewhere closes the menu', async () => {
    setup();
    await userEvent.click(menuButton());
    await userEvent.click(screen.getByRole('heading', { name: 'Your foundation' }));
    expect(screen.queryByRole('button', { name: 'Restart game' })).toBeNull();
  });

  async function openDialog() {
    await userEvent.click(menuButton());
    await userEvent.click(screen.getByRole('button', { name: 'Restart game' }));
    return screen.getByRole('alertdialog');
  }

  it('dialog is modal, labelled and moves focus to the safe button', async () => {
    setup();
    const dlg = await openDialog();
    expect(dlg).toHaveAttribute('aria-modal', 'true');
    expect(dlg).toHaveAccessibleName('Restart the game?');
    expect(dlg).toHaveAccessibleDescription(/can’t be undone/);
    expect(within(dlg).getByRole('button', { name: 'Keep playing' })).toHaveFocus();
  });

  it('Escape cancels without restarting and returns focus to the menu button', async () => {
    const { onRestart } = setup();
    await openDialog();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(onRestart).not.toHaveBeenCalled();
    expect(menuButton()).toHaveFocus();
  });

  it('Keep playing returns focus to the menu button', async () => {
    setup();
    await openDialog();
    await userEvent.click(screen.getByRole('button', { name: 'Keep playing' }));
    expect(menuButton()).toHaveFocus();
  });

  it('Tab stays inside the dialog', async () => {
    setup();
    const dlg = await openDialog();
    await userEvent.tab();
    expect(within(dlg).getByRole('button', { name: 'Yes, restart' })).toHaveFocus();
    await userEvent.tab();
    expect(within(dlg).getByRole('button', { name: 'Keep playing' })).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(within(dlg).getByRole('button', { name: 'Yes, restart' })).toHaveFocus();
  });

  it('re-rendering the hub does not steal focus back into the dialog', async () => {
    const props = { onNext: vi.fn(), onOpen: vi.fn(), onRestart: vi.fn() };
    const { rerender } = render(<Hub view={hubView()} {...props} />);
    await userEvent.click(menuButton());
    await userEvent.click(screen.getByRole('button', { name: 'Restart game' }));
    await userEvent.tab();
    const yes = screen.getByRole('button', { name: 'Yes, restart' });
    expect(yes).toHaveFocus();
    rerender(<Hub view={hubView({ publicTrust: 10 })} {...props} />);
    expect(yes).toHaveFocus();
  });

  it('confirming restarts exactly once', async () => {
    const { onRestart } = setup();
    await openDialog();
    await userEvent.click(screen.getByRole('button', { name: 'Yes, restart' }));
    expect(onRestart).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});

describe('Headings: one h1 per screen, no skipped levels', () => {
  const noop = () => {};
  const screens: [string, () => ReturnType<typeof render>][] = [
    ['Title', () => render(<Title canContinue ideasFound={0} ideasTotal={14} continueYear={2} onNewGame={noop} onContinue={noop} />)],
    ['MissionSelect', () => render(<MissionSelect missions={missionViews()} onStart={noop} onBack={noop} />)],
    ['Hub', () => render(<Hub view={hubView()} onNext={noop} onOpen={noop} onRestart={noop} />)],
    ['HowTo', () => render(<HowTo onBack={noop} />)],
    ['Reviewers', () => render(<Reviewers types={reviewerTypeViews()} onBack={noop} onEditScheme={noop} />)],
    ['IdeaCollection (some found)', () => render(<IdeaCollection ideas={ideaViews()} total={14} onBack={noop} />)],
    ['IdeaCollection (none found)', () => render(<IdeaCollection ideas={ideaViews([])} total={14} onBack={noop} />)],
    ['Newsroom', () => render(<Newsroom items={newsItems()} onBack={noop} />)],
    ['Newsroom (empty)', () => render(<Newsroom items={[]} onBack={noop} />)],
  ];
  it.each(screens)('%s', (_name, mount) => {
    mount();
    const levels = screen.getAllByRole('heading').map((h) => Number(h.tagName[1]));
    expect(levels.filter((l) => l === 1)).toHaveLength(1);
    expect(levels[0]).toBe(1);
    for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
  });

  it('every button on every screen has an accessible name and no emoji appears', () => {
    for (const [, mount] of screens) {
      const { container, unmount } = mount();
      for (const b of screen.getAllByRole('button')) expect(b).toHaveAccessibleName();
      expect(hasEmoji(container.textContent ?? '')).toBe(false);
      for (const svg of Array.from(container.querySelectorAll('svg')))
        expect(svg.closest('[aria-hidden="true"]') ?? svg.getAttribute('aria-hidden') ?? svg.getAttribute('aria-label')).toBeTruthy();
      unmount();
    }
  });
});

describe('Other screens at the extremes', () => {
  it('Idea Collection with 0 and 14 ideas', () => {
    const none = Array.from({ length: 14 }, (_, i): IdeaCardView => ({
      id: `i${i}`,
      number: String(i + 1).padStart(2, '0'),
      title: `Idea ${i}`,
      text: 'text',
      unlocked: false,
    }));
    const { unmount } = render(<IdeaCollection ideas={none} total={14} onBack={() => {}} />);
    expect(screen.getByText('0 of 14 found')).toBeInTheDocument();
    expect(screen.getAllByText('Not found yet')).toHaveLength(14);
    unmount();
    render(<IdeaCollection ideas={none.map((i) => ({ ...i, unlocked: true }))} total={14} onBack={() => {}} />);
    expect(screen.getByText('14 of 14 found')).toBeInTheDocument();
    expect(screen.queryByText('Not found yet')).toBeNull();
  });

  it('Idea Collection with no ideas at all does not crash', () => {
    render(<IdeaCollection ideas={[]} total={14} onBack={() => {}} />);
    expect(screen.getByText('0 of 14 found')).toBeInTheDocument();
  });

  it('Newsroom with 30 items lists newest first and keeps duplicate years', () => {
    const items: NewsItem[] = Array.from({ length: 30 }, (_, i) => ({
      year: (i % 10) + 1,
      headline: `Headline ${i}`,
      tone: (['good', 'bad', 'neutral'] as const)[i % 3],
    }));
    render(<Newsroom items={items} onBack={() => {}} />);
    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(30);
    const years = rows.map((r) => Number(/Year (\d+)/.exec(r.textContent ?? '')![1]));
    expect([...years].sort((a, b) => b - a)).toEqual(years);
  });

  it('Newsroom does not mutate the items it is given', () => {
    const items = newsItems();
    const before = items.map((i) => i.headline);
    render(<Newsroom items={items} onBack={() => {}} />);
    expect(items.map((i) => i.headline)).toEqual(before);
  });

  it('Reviewers copes with no blocks in the scheme', () => {
    render(<Reviewers types={reviewerTypeViews(reviewerTypeViews().map(() => ({ inScheme: 0 })))} onBack={() => {}} onEditScheme={() => {}} />);
    expect(screen.getAllByText('0 in your scheme')).toHaveLength(5);
  });

  it('Reviewers copes with an empty type list', () => {
    render(<Reviewers types={[]} onBack={() => {}} onEditScheme={() => {}} />);
    expect(screen.getByRole('button', { name: 'Edit Scheme' })).toBeInTheDocument();
  });

  it('Mission select keeps Start disabled until a pick, then enables it', async () => {
    const onStart = vi.fn();
    render(<MissionSelect missions={missionViews()} onStart={onStart} onBack={() => {}} />);
    const start = screen.getByRole('button', { name: /start year 1/i });
    expect(start).toBeDisabled();
    await userEvent.click(start);
    expect(onStart).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: /reliable/i }));
    expect(screen.getByRole('button', { name: /start year 1/i })).toBeEnabled();
    await userEvent.click(screen.getByRole('button', { name: /start year 1/i }));
    expect(onStart).toHaveBeenCalledWith('reliable');
  });

  it('Mission select never mentions trustworthiness', () => {
    const { container } = render(<MissionSelect missions={missionViews()} onStart={() => {}} onBack={() => {}} />);
    expect(container.textContent).not.toMatch(/trustworth/i);
  });
});

describe('hub.css rules', () => {
  const css = readFileSync('src/styles/hub.css', 'utf8');

  it('uses only weights 400 to 600', () => {
    for (const m of css.matchAll(/font-weight:\s*([^;]+);/g)) expect(['400', '500', '600']).toContain(m[1].trim());
    expect(css).not.toMatch(/\bbold\b/);
  });

  it('keeps the hub stat number near 30px', () => {
    expect(css).toMatch(/\.big-num\s*{[^}]*font-size:\s*30px/);
  });

  it('stacks the hub grid at 720px and below', () => {
    const block = css.slice(css.indexOf('@media (max-width: 720px)'));
    expect(block).toMatch(/\.hub-grid\s*{[^}]*grid-template-columns:\s*1fr/);
  });

  it('has no fixed width above 328px (a 360px phone minus gutters)', () => {
    for (const m of css.matchAll(/(?<![-\w])(?:min-)?width:\s*(\d+)px/g)) expect(Number(m[1])).toBeLessThanOrEqual(328);
  });

  it('grid minimums can shrink below the card width on tiny screens', () => {
    expect(css).not.toMatch(/minmax\((?!min\()\d+px/);
  });

  it('does not use bare hex text colours outside the token palette for body text', () => {
    // Every colour: declaration should be a token or white/near-white on a dark fill.
    const allowed = new Set(['#cbd5e1']) // checked in the contrast table below;
    for (const m of css.matchAll(/(?<![-\w])color:\s*(#[0-9a-f]{3,6})/gi)) expect(allowed.has(m[1].toLowerCase())).toBe(true);
  });
});

describe('contrast of the colour pairs used in hub.css', () => {
  const lum = (hex: string) => {
    const c = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const ratio = (a: string, b: string) => {
    const [x, y] = [lum(a), lum(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  it.each([
    ['muted on panel', '#4b5563', '#f6f7f9'],
    ['muted on white', '#4b5563', '#ffffff'],
    ['muted on navy tint', '#4b5563', '#eff3fb'],
    ['body on panel', '#374151', '#f6f7f9'],
    ['navy on tint', '#1e3a8a', '#eff3fb'],
    ['white on orange', '#ffffff', '#c2410c'],
    ['orange on white', '#c2410c', '#ffffff'],
    ['orange on panel', '#c2410c', '#f6f7f9'],
    ['orange on navy tint', '#c2410c', '#eff3fb'],
    ['white on disabled grey', '#ffffff', '#6b7280'],
    ['pale slate on ink', '#cbd5e1', '#111827'],
  ])('%s is at least 4.5:1', (_n, fg, bg) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
});
