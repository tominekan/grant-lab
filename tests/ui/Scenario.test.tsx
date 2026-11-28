// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Scenario } from '../../src/screens/Scenario';
import { scenarioView } from './fixtures/story';

function setup(over = {}) {
  const onChoose = vi.fn();
  const view = scenarioView(over);
  const utils = render(<Scenario view={view} onChoose={onChoose} />);
  return { onChoose, view, ...utils };
}

describe('Scenario screen', () => {
  it('shows the newspaper, section, headline, dek', () => {
    const { view } = setup();
    expect(screen.getByText(/the daily ledger/i)).toBeInTheDocument();
    expect(screen.getByText(view.section)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: view.headline })).toBeInTheDocument();
    expect(screen.getByText(view.dek)).toBeInTheDocument();
  });

  it('shows the question, kicker and prompt', () => {
    const { view } = setup();
    expect(screen.getByRole('heading', { name: /what do you do\?/i })).toBeInTheDocument();
    expect(screen.getByText(view.kicker)).toBeInTheDocument();
    expect(screen.getByText(view.prompt)).toBeInTheDocument();
  });

  it('top bar shows year, public trust and budget', () => {
    setup();
    expect(screen.getByText(/year 3 of 10/i)).toBeInTheDocument();
    expect(screen.getByText(/public trust/i)).toBeInTheDocument();
    expect(screen.getByText('72')).toBeInTheDocument();
    expect(screen.getByText('$14k')).toBeInTheDocument();
  });

  it('has exactly two choice buttons with letter, label, description and cost', () => {
    const { view } = setup();
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(2);
    view.choices.forEach((c, i) => {
      const b = buttons[i];
      expect(b).toHaveTextContent(c.letter);
      expect(b).toHaveTextContent(c.label);
      expect(b).toHaveTextContent(c.description);
      expect(b).toHaveTextContent(c.costLabel);
    });
  });

  it('clicking A calls onChoose(0), B calls onChoose(1)', async () => {
    const user = userEvent.setup();
    const { onChoose } = setup();
    await user.click(screen.getByRole('button', { name: /redesign the process/i }));
    expect(onChoose).toHaveBeenLastCalledWith(0);
    await user.click(screen.getByRole('button', { name: /say nothing/i }));
    expect(onChoose).toHaveBeenLastCalledWith(1);
    expect(onChoose).toHaveBeenCalledTimes(2);
  });

  it('a disabled choice is a disabled button with its reason and does not fire', async () => {
    const user = userEvent.setup();
    const base = scenarioView();
    const { onChoose } = setup({
      choices: [
        { ...base.choices[0], disabled: true, disabledReason: 'Not enough budget' },
        base.choices[1],
      ],
    });
    const a = screen.getByRole('button', { name: /redesign the process/i });
    expect(a).toBeDisabled();
    expect(a).toHaveTextContent('Not enough budget');
    await user.click(a);
    expect(onChoose).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /say nothing/i })).toBeEnabled();
  });

  it('does not reveal effects before choosing', () => {
    const { container } = setup();
    const text = container.textContent ?? '';
    // cost labels like "−$4k" are allowed; signed numeric deltas are not
    expect(text).not.toMatch(/[+−-]\s?\d/);
  });

  it('keyboard: tab to a choice and Enter chooses it', async () => {
    const user = userEvent.setup();
    const { onChoose } = setup();
    await user.tab();
    const first = screen.getAllByRole('button')[0];
    expect(first).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onChoose).toHaveBeenCalledWith(0);
    await user.tab();
    await user.keyboard('{Enter}');
    expect(onChoose).toHaveBeenLastCalledWith(1);
  });

  it('renders an accessible bars chart', () => {
    setup();
    const chart = screen.getAllByRole('img').find((e) => /elite schools/i.test(e.getAttribute('aria-label') ?? ''));
    expect(chart).toBeDefined();
    const label = chart!.getAttribute('aria-label')!;
    for (const s of ['5 elite schools', '80%', 'Everyone else', '20%']) expect(label).toContain(s);
  });

  it('renders no chart when chart is null', () => {
    setup({ chart: null });
    expect(screen.queryAllByRole('img').filter((e) => /elite schools/i.test(e.getAttribute('aria-label') ?? ''))).toHaveLength(0);
    expect(screen.queryByText('80%')).toBeNull();
    expect(screen.getByRole('heading', { name: /what do you do/i })).toBeInTheDocument();
  });

  it('contains no emoji', () => {
    const { container } = setup();
    expect(container.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
    void within;
  });
});
