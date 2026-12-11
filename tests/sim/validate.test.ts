import { describe, expect, it } from 'vitest';
import { series } from '../helpers';
import { DEFAULT_SCHEME, line, reviewer } from '../../src/sim/scheme';
import { FUNDED_ID, POOL_ID, type Scheme } from '../../src/sim/types';
import { validateScheme } from '../../src/sim/validate';

const withLines = (base: Scheme, ...extra: Scheme['lines']): Scheme => ({ ...base, lines: [...base.lines, ...extra] });

describe('validateScheme', () => {
  it('accepts the default scheme', () => {
    expect(validateScheme(DEFAULT_SCHEME)).toEqual({ ok: true, errors: [] });
  });

  it('catches a same-year cycle', () => {
    const s = withLines(series('generalScientists', 'relevantExperts'), line('r2', 'turnedDown', 'r1', 'everyone'));
    const v = validateScheme(s);
    expect(v.ok).toBe(false);
    expect(v.errors.join(' ')).toMatch(/loop/);
  });

  it('catches an orphan block', () => {
    const s: Scheme = { ...series('generalScientists'), reviewers: [...series('generalScientists').reviewers, reviewer('lonely', 'relevantExperts')] };
    const v = validateScheme(s);
    expect(v.ok).toBe(false);
    expect(v.errors.join(' ')).toMatch(/no incoming line/);
  });

  it('catches a missing path to Funded', () => {
    const s: Scheme = {
      reviewers: [reviewer('r1', 'generalScientists')],
      lines: [line(POOL_ID, 'out', 'r1', 'everyone')],
      grantSlots: 8,
    };
    const v = validateScheme(s);
    expect(v.ok).toBe(false);
    expect(v.errors.join(' ')).toMatch(/no path/);
  });

  it('allows a Try-again line back to the pool from Turned down, but not from Reviewed', () => {
    const base = series('generalScientists');
    expect(validateScheme(withLines(base, line('r1', 'turnedDown', POOL_ID, 'tryAgain'))).ok).toBe(true);
    expect(validateScheme(withLines(base, line('r1', 'reviewed', POOL_ID, 'tryAgain'))).ok).toBe(false);
  });

  it('rejects a Try-again line that ends anywhere but the pool', () => {
    const s = withLines(series('generalScientists', 'relevantExperts'), line('r2', 'turnedDown', 'r1', 'tryAgain'));
    expect(validateScheme(s).ok).toBe(false);
  });

  it('rejects Best straight from the unscored pool', () => {
    const s: Scheme = { reviewers: [], lines: [line(POOL_ID, 'out', FUNDED_ID, 'best', 8)], grantSlots: 8 };
    expect(validateScheme(s).ok).toBe(false);
  });

  it('rejects a quality bar outside 0–1', () => {
    const base = series('generalScientists');
    const withBar = (bar: number): Scheme => ({ ...base, reviewers: [{ ...base.reviewers[0], bar }] });
    for (const bar of [0, 0.5, 1]) expect(validateScheme(withBar(bar)).ok).toBe(true);
    for (const bar of [-0.1, 1.2, NaN]) expect(validateScheme(withBar(bar)).errors.join(' ')).toMatch(/quality bar/);
  });

  it('requires ordinary lines to point to a later column', () => {
    const s: Scheme = {
      reviewers: [reviewer('r1', 'generalScientists', 1), reviewer('r2', 'relevantExperts', 1)],
      lines: [
        line(POOL_ID, 'out', 'r1', 'everyone'),
        line('r1', 'reviewed', 'r2', 'everyone'),
        line('r2', 'reviewed', FUNDED_ID, 'best', 8),
      ],
      grantSlots: 8,
    };
    expect(validateScheme(s).errors.join(' ')).toMatch(/right/);
  });

  it('rejects a column below 1', () => {
    const s = series('generalScientists');
    expect(validateScheme({ ...s, reviewers: [{ ...s.reviewers[0], column: 0 }] }).ok).toBe(false);
  });
});
