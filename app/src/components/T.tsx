import React from 'react';
import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';
import { useI18n } from '../i18n';
import { colors, fonts } from '../theme';

export type Variant = 'display' | 'title' | 'h2' | 'body' | 'small' | 'label' | 'mono' | 'monoSmall' | 'monoBig';

type Props = TextProps & { variant?: Variant; color?: string; weight?: 'normal' | 'bold'; align?: TextStyle['textAlign']; /** Always Latin content (brand, symbols): keep the custom font in zh. */ latin?: boolean };

/**
 * Typography. Space Grotesk / JetBrains Mono have no CJK glyphs, so for zh the non-mono variants
 * use the system font (Noto Sans CJK TC on Android) which renders 繁中 cleanly.
 */
export function T({ variant = 'body', color, weight, align, latin, style, ...rest }: Props) {
  const { lang } = useI18n();
  const base = styles[variant];
  const isMono = variant.startsWith('mono') || variant === 'label';
  const cjk = lang === 'zh' && !isMono && !latin;
  const family: TextStyle = cjk
    ? { fontFamily: 'sans-serif', fontWeight: variant === 'display' || variant === 'title' || variant === 'h2' || weight === 'bold' ? '700' : '400' }
    : weight === 'bold' && !isMono
      ? { fontFamily: fonts.display }
      : weight === 'bold'
        ? { fontFamily: fonts.monoBold }
        : {};
  return (
    <Text
      {...rest}
      style={[base, family, color ? { color } : null, align ? { textAlign: align } : null, style]}
      maxFontSizeMultiplier={1.4}
    />
  );
}

const styles = StyleSheet.create({
  display: { fontFamily: fonts.display, fontSize: 40, lineHeight: 46, color: colors.text, letterSpacing: 1.5 },
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, color: colors.text },
  h2: { fontFamily: fonts.display, fontSize: 17, lineHeight: 24, color: colors.text },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.text },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.textDim },
  label: { fontFamily: fonts.monoBold, fontSize: 11, lineHeight: 15, letterSpacing: 1.2, color: colors.textDim, textTransform: 'uppercase' },
  mono: { fontFamily: fonts.mono, fontSize: 14, lineHeight: 20, color: colors.text },
  monoSmall: { fontFamily: fonts.mono, fontSize: 12, lineHeight: 17, color: colors.textDim },
  monoBig: { fontFamily: fonts.monoBold, fontSize: 30, lineHeight: 36, color: colors.text },
});
