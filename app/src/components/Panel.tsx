import React from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';
import { alpha, colors, radius } from '../theme';

type Props = ViewProps & { accent?: string; brackets?: boolean; padded?: boolean };

/** Bordered panel with optional neon corner brackets (the "HUD" look). */
export function Panel({ accent = colors.cyan, brackets = false, padded = true, style, children, ...rest }: Props) {
  return (
    <View style={[styles.panel, padded && styles.pad, { borderColor: alpha(accent, 0.22) }, style]} {...rest}>
      {brackets && (
        <>
          <View style={[styles.corner, styles.tl, { borderColor: accent }]} />
          <View style={[styles.corner, styles.tr, { borderColor: accent }]} />
          <View style={[styles.corner, styles.bl, { borderColor: accent }]} />
          <View style={[styles.corner, styles.br, { borderColor: accent }]} />
        </>
      )}
      {children}
    </View>
  );
}

const C = 12;
const styles = StyleSheet.create({
  panel: { backgroundColor: alpha(colors.panel, 0.92), borderWidth: 1, borderRadius: radius.m },
  pad: { padding: 16 },
  corner: { position: 'absolute', width: C, height: C },
  tl: { top: -1, left: -1, borderTopWidth: 2, borderLeftWidth: 2, borderTopLeftRadius: radius.m },
  tr: { top: -1, right: -1, borderTopWidth: 2, borderRightWidth: 2, borderTopRightRadius: radius.m },
  bl: { bottom: -1, left: -1, borderBottomWidth: 2, borderLeftWidth: 2, borderBottomLeftRadius: radius.m },
  br: { bottom: -1, right: -1, borderBottomWidth: 2, borderRightWidth: 2, borderBottomRightRadius: radius.m },
});
