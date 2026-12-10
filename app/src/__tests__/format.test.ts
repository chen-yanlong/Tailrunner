import type { TokenSummary } from '../api/types';
import { compactNumber, formatAge, formatAmount, formatInt, formatPct, formatUsd } from '../lib/format';
import { filterTokens, gradeForScore, sortTokens } from '../lib/sort';
import wallet from '../mock/wallet.json';
import { isSeekerModel } from '../lib/device';

describe('format', () => {
  it('formats USD', () => {
    expect(formatUsd(null)).toBe('—');
    expect(formatUsd(0)).toBe('$0');
    expect(formatUsd(1234.5)).toBe('$1,234.50');
    expect(formatUsd(2645.9, { compact: true })).toBe('$2,645.90');
    expect(formatUsd(489900, { compact: true })).toBe('$490K');
    expect(formatUsd(62590000, { compact: true })).toBe('$62.6M');
    expect(formatUsd(0.00837)).toBe('$0.00837');
    expect(formatUsd(0.0000041)).toBe('$0.0000041');
    expect(formatUsd(0.088)).toBe('$0.088');
  });
  it('formats amounts, pct, ints, ages', () => {
    expect(formatAmount(90000000)).toBe('90M');
    expect(formatAmount(52000)).toBe('52,000');
    expect(formatAmount(3.28414)).toBe('3.2841');
    expect(formatAmount(0)).toBe('0');
    expect(formatPct(184.2)).toBe('+184%');
    expect(formatPct(-3.55)).toBe('-3.5%'.replace('3.5', (-3.55).toFixed(1).slice(1)));
    expect(formatPct(78.4, { signed: false })).toBe('78.4%');
    expect(formatPct(null)).toBe('—');
    expect(formatInt(46215)).toBe('46,215');
    expect(compactNumber(1500)).toBe('1.5K');
    expect(formatAge(0.4167)).toBe('10h');
    expect(formatAge(4)).toBe('4d');
    expect(formatAge(800)).toBe('2.2y');
    expect(formatAge(null)).toBe('—');
  });
});

describe('sorting & grading', () => {
  const tokens = wallet.tokens as unknown as TokenSummary[];
  it('sorts danger → caution → unknown → safe, then by USD value', () => {
    const shuffled = [...tokens].reverse();
    const sorted = sortTokens(shuffled);
    const order = sorted.map((t) => t.level);
    const rank = { danger: 0, caution: 1, unknown: 2, safe: 3 } as const;
    for (let i = 1; i < order.length; i++) expect(rank[order[i]]).toBeGreaterThanOrEqual(rank[order[i - 1]]);
    expect(sorted.map((t) => t.mint)).toEqual(tokens.map((t) => t.mint)); // matches API order
    expect(sorted[0].symbol).toBe('RUGCAT');
  });
  it('filters by level', () => {
    expect(filterTokens(tokens, 'all')).toHaveLength(tokens.length);
    expect(filterTokens(tokens, 'danger').every((t) => t.level === 'danger')).toBe(true);
  });
  it('grades scores per RISK-RULES', () => {
    expect([90, 85, 84, 70, 55, 54, 40, 39, null].map(gradeForScore)).toEqual(['A', 'A', 'B', 'B', 'C', 'D', 'D', 'F', null]);
    expect(gradeForScore(wallet.score)).toBe(wallet.grade);
  });
  it('detects Seeker model names', () => {
    expect(isSeekerModel('Seeker')).toBe(true);
    expect(isSeekerModel('SEEKER')).toBe(true);
    expect(isSeekerModel('Pixel 8')).toBe(false);
    expect(isSeekerModel('')).toBe(false);
  });
});
