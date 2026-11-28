// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MissionSelect } from '../../src/screens/MissionSelect';
import { hasEmoji, missionViews } from './fixtures/hub';

function setup() {
  const onStart = vi.fn();
  const onBack = vi.fn();
  const missions = missionViews();
  const utils = render(<MissionSelect missions={missions} onStart={onStart} onBack={onBack} />);
  return { onStart, onBack, missions, ...utils };
}

const missionButton = (title: RegExp) => screen.getByRole('button', { name: title });

describe('MissionSelect', () => {
  it('renders four mission buttons, none pressed at first', () => {
    const { missions } = setup();
    for (const m of missions) {
      const b = missionButton(new RegExp(m.title.replace(/[&]/g, '\\&'), 'i'));
      expect(b).toHaveAttribute('aria-pressed', 'false');
    }
    expect(screen.getAllByRole('button', { pressed: false })).toHaveLength(4);
  });

  it('shows each mission description and its weights', () => {
    const { missions } = setup();
    for (const m of missions) expect(screen.getByText(m.description)).toBeInTheDocument();
    expect(screen.getAllByText('Public trust').length).toBeGreaterThanOrEqual(1);
  });

  it('Start is disabled until a mission is picked', async () => {
    setup();
    const start = screen.getByRole('button', { name: /start/i });
    expect(start).toBeDisabled();
    await userEvent.click(missionButton(/bold ideas/i));
    expect(start).toBeEnabled();
  });

  it('clicking a disabled Start does nothing', async () => {
    const { onStart } = setup();
    await userEvent.click(screen.getByRole('button', { name: /start/i }));
    expect(onStart).not.toHaveBeenCalled();
  });

  it('picking then Start calls onStart with that mission id', async () => {
    const { onStart } = setup();
    await userEvent.click(missionButton(/reliable/i));
    expect(missionButton(/reliable/i)).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: /start/i }));
    expect(onStart).toHaveBeenCalledWith('reliable');
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('selecting another mission switches the selection', async () => {
    const { onStart } = setup();
    await userEvent.click(missionButton(/fast & cheap/i));
    await userEvent.click(missionButton(/fair & inclusive/i));
    expect(missionButton(/fast & cheap/i)).toHaveAttribute('aria-pressed', 'false');
    expect(missionButton(/fair & inclusive/i)).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: /start/i }));
    expect(onStart).toHaveBeenCalledWith('fairInclusive');
  });

  it('Back calls onBack', async () => {
    const { onBack } = setup();
    await userEvent.click(screen.getByRole('button', { name: /back/i }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('never mentions Trustworthiness', () => {
    const { container } = setup();
    expect(container.textContent).not.toMatch(/trustworth/i);
  });

  it('accessibility smoke: buttons named, no emoji', () => {
    const { container } = setup();
    for (const el of screen.getAllByRole('button')) expect(el).toHaveAccessibleName();
    expect(hasEmoji(container.textContent ?? '')).toBe(false);
  });

  it('mission list is scoped inside the page (sanity)', () => {
    setup();
    expect(within(document.body).getAllByRole('button').length).toBeGreaterThanOrEqual(6);
  });
});
