import type { Level, Severity, TokenSummary } from '../api/types';

export const LEVEL_ORDER: Record<Level, number> = { danger: 0, caution: 1, unknown: 2, safe: 3 };
export const SEVERITY_ORDER: Record<Severity, number> = { high: 0, medium: 1, low: 2, info: 3 };

/** API order: danger → caution → unknown → safe; within a level by usdValue desc (nulls last), then amount desc. */
export function sortTokens(tokens: readonly TokenSummary[]): TokenSummary[] {
  return [...tokens].sort(
    (a, b) =>
      LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] ||
      (b.usdValue ?? -1) - (a.usdValue ?? -1) ||
      b.amount - a.amount,
  );
}

export type LevelFilter = Level | 'all';

export function filterTokens(tokens: readonly TokenSummary[], filter: LevelFilter): TokenSummary[] {
  return filter === 'all' ? [...tokens] : tokens.filter((t) => t.level === filter);
}

export function gradeForScore(score: number | null | undefined): 'A' | 'B' | 'C' | 'D' | 'F' | null {
  if (score == null) return null;
  if (score >= 85) return 'A';
  if (score >= 70) return 'B';
  if (score >= 55) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}
