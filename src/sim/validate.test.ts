import { describe, expect, it } from 'vitest';
import { series } from '../test/helpers';
import { DEFAULT_SCHEME, line, reviewer } from './scheme';
import { FUNDED_ID, POOL_ID, type Scheme } from './types';
import { validateScheme } from './validate';

const withLines = (base: Scheme, ...extra: Scheme['lines']): Scheme => ({ ...base, lines: [...base.lines, ...extra] });

describe('validateScheme', () => {
  it('accepts the default scheme', () => {
    expect(validateScheme(DEFAULT_SCHEME)).toEqual({ ok: true, errors: [] });
  });

  it('catches a same-year cycle', () => {
    const s = withLines(series('generalScientists', 'relevantExperts'), line('r2', 'rejected', 'r1', 'passAll'));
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
      lines: [line(POOL_ID, 'out', 'r1', 'passAll')],
      grantSlots: 8,
    };
    const v = validateScheme(s);
    expect(v.ok).toBe(false);
    expect(v.errors.join(' ')).toMatch(/no path/);
  });

  it('allows a Resubmit loop back to the pool from Needs Review or Rejected', () => {
    const s = withLines(series('generalScientists'), line('r1', 'needsReview', POOL_ID, 'resubmit'));
    expect(validateScheme(s).ok).toBe(true);
  });

  it('rejects a Resubmit line from Accepted', () => {
    const s = withLines(series('generalScientists'), line('r1', 'accepted', POOL_ID, 'resubmit'));
    expect(validateScheme(s).ok).toBe(false);
  });

  it('rejects a Resubmit line that ends anywhere but the pool', () => {
    const s = withLines(series('generalScientists', 'relevantExperts'), line('r2', 'rejected', 'r1', 'resubmit'));
    expect(validateScheme(s).ok).toBe(false);
  });

  it('only lets a second-chance pool start from Rejected', () => {
    const base = series('generalScientists', 'relevantExperts');
    expect(validateScheme(withLines(base, line('r1', 'rejected', 'r2', 'secondChance', 10, 1))).ok).toBe(true);
    expect(validateScheme(withLines(base, line('r1', 'needsReview', 'r2', 'secondChance', 10, 1))).ok).toBe(false);
  });

  it('rejects Top k straight from the unscored pool', () => {
    const s: Scheme = { reviewers: [], lines: [line(POOL_ID, 'out', FUNDED_ID, 'top', 8)], grantSlots: 8 };
    expect(validateScheme(s).ok).toBe(false);
  });
});
