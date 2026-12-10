import type { Level, Severity } from '../api/types';

export const colors = {
  bg: '#07070B',
  bgRaised: '#0E0E16',
  panel: '#11111B',
  panelHi: '#181826',
  border: '#24243A',
  borderHi: '#34345A',
  text: '#ECEFF7',
  textDim: '#A3AABD', // ≥ 7:1 on bg
  textMute: '#7B8299', // ≥ 4.5:1 on bg
  cyan: '#00F0FF',
  magenta: '#FF2BD6',
  safe: '#39FF88',
  caution: '#FFC23D',
  danger: '#FF3B5C',
  unknown: '#8A8FA3',
  onAccent: '#05050A',
} as const;

export const levelColor: Record<Level, string> = {
  safe: colors.safe,
  caution: colors.caution,
  danger: colors.danger,
  unknown: colors.unknown,
};

export const severityColor: Record<Severity, string> = {
  high: colors.danger,
  medium: colors.caution,
  low: colors.cyan,
  info: colors.unknown,
};

export const gradeColor = (g: string | null | undefined): string =>
  g === 'A' || g === 'B' ? colors.safe : g === 'C' ? colors.caution : g === 'D' || g === 'F' ? colors.danger : colors.unknown;

export const fonts = {
  display: 'SpaceGrotesk_700Bold',
  body: 'SpaceGrotesk_500Medium',
  mono: 'JetBrainsMono_400Regular',
  monoBold: 'JetBrainsMono_700Bold',
} as const;

export const space = (n: number) => n * 4;
export const radius = { s: 6, m: 10, l: 16 } as const;

/** Hex color with alpha (0–1). */
export function alpha(hex: string, a: number): string {
  const h = Math.round(Math.max(0, Math.min(1, a)) * 255)
    .toString(16)
    .padStart(2, '0');
  return hex + h;
}
