const nf = (opts: Intl.NumberFormatOptions) => new Intl.NumberFormat('en-US', opts);

/** $1,234.56 · $12.3K · $4.5M · $0.000012 — compact for big, precise for tiny prices. */
export function formatUsd(v: number | null | undefined, opts: { compact?: boolean } = {}): string {
  if (v == null || !Number.isFinite(v)) return '—';
  const abs = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  if (abs === 0) return '$0';
  if (opts.compact && abs >= 10_000) {
    return sign + '$' + compactNumber(abs);
  }
  if (abs >= 1) return sign + '$' + nf({ minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(abs);
  if (abs >= 0.01) return sign + '$' + nf({ maximumFractionDigits: 4 }).format(abs);
  return sign + '$' + formatTiny(abs);
}

/** Price formatting with significant digits for sub-cent prices: 0.0000041 → 0.0000041 */
function formatTiny(abs: number): string {
  if (abs < 1e-12) return '<0.000000000001';
  const s = abs.toPrecision(3);
  if (s.includes('e')) {
    const [m, e] = s.split('e');
    const exp = Math.abs(Number(e));
    const digits = m.replace('.', '');
    return '0.' + '0'.repeat(exp - 1) + digits.replace(/0+$/, '');
  }
  return s.replace(/0+$/, '');
}

const stripZeros = (s: string) => (s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s);

export function compactNumber(v: number): string {
  const abs = Math.abs(v);
  const units: [number, string][] = [
    [1e12, 'T'],
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'K'],
  ];
  for (const [n, u] of units) {
    if (abs >= n) {
      const x = v / n;
      const fixed = Math.abs(x) >= 100 ? x.toFixed(0) : Math.abs(x) >= 10 ? x.toFixed(1) : x.toFixed(2);
      return stripZeros(fixed) + u;
    }
  }
  return nf({ maximumFractionDigits: 2 }).format(v);
}

/** Token amount: 4.2M, 52,000, 3.2841, 0.000123 */
export function formatAmount(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—';
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return compactNumber(v);
  if (abs >= 1000) return nf({ maximumFractionDigits: 0 }).format(v);
  if (abs >= 1) return nf({ maximumFractionDigits: 4 }).format(v);
  if (abs === 0) return '0';
  return formatTiny(abs);
}

export function formatPct(v: number | null | undefined, opts: { signed?: boolean } = { signed: true }): string {
  if (v == null || !Number.isFinite(v)) return '—';
  const s = Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(1);
  return (opts.signed && v > 0 ? '+' : '') + s + '%';
}

export function formatInt(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—';
  return nf({ maximumFractionDigits: 0 }).format(v);
}

/** Pool age in days → "10h" / "4.5d" / "1.3y" */
export function formatAge(days: number | null | undefined): string {
  if (days == null || !Number.isFinite(days)) return '—';
  if (days < 1) return `${Math.max(1, Math.round(days * 24))}h`;
  if (days < 365) return `${days < 10 ? days.toFixed(1).replace(/\.0$/, '') : Math.round(days)}d`;
  return `${(days / 365).toFixed(1).replace(/\.0$/, '')}y`;
}
