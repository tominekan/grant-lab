// @vitest-environment jsdom
/**
 * Draw a line by dragging from a port to a block (test-first). Contract:
 *  - pointerdown (primary button) on a port button, then moving the pointer more than a few pixels, starts a
 *    "wire": a dashed preview path (.se-wire) from the port to the pointer. A press without movement stays a click.
 *  - pointer moves and the release are tracked on window; the block under the pointer is found with
 *    document.elementFromPoint(...).closest('[data-block]') (stubbed here: jsdom has no hit-testing).
 *  - while wiring, every block in connectTargets(scheme, from, port) has class is-wire-target; the one under the
 *    pointer also has is-wire-over.
 *  - releasing over another block dispatches connect (Line settings opens for the new line, as with the list);
 *    an invalid target shows the applyEdit error in role="alert". Releasing over nothing, over the source block,
 *    pressing Escape or pointercancel cancels silently.
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { connectTargets } from '../../../src/game/schemeEditor';
import { SchemeEditor } from '../../../src/screens/scheme/SchemeEditor';
import type { Port, Scheme } from '../../../src/sim/types';
import { BUDGET, YEAR, defaultScheme, schemeWorld } from '../fixtures/scheme';

function setup(scheme: Scheme = defaultScheme()) {
  return render(<SchemeEditor scheme={scheme} world={schemeWorld()} budget={BUDGET} year={YEAR} onSave={vi.fn()} onBack={vi.fn()} />);
}

afterEach(() => {
  // @ts-expect-error jsdom has no elementFromPoint; each test installs its own stub.
  delete document.elementFromPoint;
});

/** Make the pointer "be over" this element (or nothing). */
const hit = (el: Element | null) => {
  document.elementFromPoint = () => el;
};
const port = (name: string) => screen.getByRole('button', { name: `Connect from ${name}` });
const block = (name: string) => screen.getByRole('group', { name });
const lineBtn = (name: RegExp) => screen.queryByRole('button', { name });
const wire = () => document.querySelector('.se-wire');
const at = (x: number, y = x) => ({ clientX: x, clientY: y, pointerId: 1, button: 0, isPrimary: true });

/** Press on a port and move far enough to start a wire, hovering `over`. */
function startWire(portName: string, over: Element | null = null) {
  hit(port(portName));
  fireEvent.pointerDown(port(portName), at(10));
  hit(over);
  fireEvent.pointerMove(window, at(80));
}
const release = (over: Element | null) => {
  hit(over);
  fireEvent.pointerUp(window, at(80));
};

describe('dragging a wire from a port', () => {
  it('connects to a valid block and opens its line settings', () => {
    setup();
    startWire('General Scientists · Reviewed', block('Funded'));
    release(block('Funded'));
    expect(lineBtn(/^Line: General Scientists · Reviewed → Funded/)).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Line settings' })).toBeInTheDocument();
    expect(wire()).toBeNull();
  });

  it('can draw a try-again line back to the pool', () => {
    setup();
    startWire('Relevant Experts · Turned down');
    release(block('Application pool'));
    expect(lineBtn(/^Line: Relevant Experts · Turned down → Application pool/)).toBeInTheDocument();
    expect(lineBtn(/^Line: Relevant Experts · Turned down → Application pool/)).toHaveTextContent(/next year/);
  });

  it('shows a dashed preview and highlights exactly the valid targets', () => {
    const scheme = defaultScheme();
    setup(scheme);
    startWire('General Scientists · Turned down');
    expect(wire()).toBeInTheDocument();
    const valid = connectTargets(scheme, 'r1', 'turnedDown' as Port);
    expect(valid.length).toBeGreaterThan(0);
    const highlighted = [...document.querySelectorAll('.is-wire-target')].map((el) => el.getAttribute('data-block'));
    expect(highlighted.sort()).toEqual([...valid].sort());
    expect(block('General Scientists')).not.toHaveClass('is-wire-target');
  });

  it('marks the valid target under the pointer, and only that one', () => {
    setup();
    startWire('General Scientists · Turned down', block('Funded'));
    expect(block('Funded')).toHaveClass('is-wire-over');
    hit(block('Relevant Experts'));
    fireEvent.pointerMove(window, at(90));
    expect(block('Funded')).not.toHaveClass('is-wire-over');
    expect(block('Relevant Experts')).toHaveClass('is-wire-over');
  });

  it('explains why an invalid target is refused', () => {
    setup();
    startWire('Relevant Experts · Turned down');
    release(block('General Scientists'));
    expect(screen.getByRole('alert')).toHaveTextContent(/.+/);
    expect(lineBtn(/^Line: Relevant Experts · Turned down → General Scientists/)).toBeNull();
  });

  it.each([
    ['over empty space', () => release(null)],
    ['over its own block', () => release(block('General Scientists'))],
    ['with Escape', () => fireEvent.keyDown(window, { key: 'Escape' })],
    ['with pointercancel', () => fireEvent.pointerCancel(window, at(80))],
  ])('cancels silently %s', (_, end) => {
    setup();
    const before = screen.getAllByRole('button', { name: /^Line:/ }).length;
    startWire('General Scientists · Reviewed');
    act(end);
    expect(wire()).toBeNull();
    expect(document.querySelector('.is-wire-target')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getAllByRole('button', { name: /^Line:/ })).toHaveLength(before);
  });

  it('a press without movement is still a click that opens the target list', () => {
    setup();
    hit(port('General Scientists · Reviewed'));
    fireEvent.pointerDown(port('General Scientists · Reviewed'), at(10));
    fireEvent.pointerUp(window, at(11));
    fireEvent.click(port('General Scientists · Reviewed'));
    expect(wire()).toBeNull();
    expect(screen.getByRole('button', { name: 'Connect to Funded' })).toBeInTheDocument();
  });

  it('a drag that ends back on its own port does not also count as a click', () => {
    setup();
    const p = port('General Scientists · Reviewed');
    startWire('General Scientists · Reviewed');
    release(p);
    fireEvent.click(p);
    expect(screen.queryByRole('button', { name: 'Connect to Funded' })).toBeNull();
  });

  it('ignores non-primary buttons', () => {
    setup();
    fireEvent.pointerDown(port('General Scientists · Reviewed'), { ...at(10), button: 2 });
    fireEvent.pointerMove(window, at(80));
    expect(wire()).toBeNull();
  });

  it('mentions dragging from a port in the footer hint', () => {
    setup();
    expect(document.querySelector('.se-footer__hint')).toHaveTextContent(/drag from a port/i);
  });
});
