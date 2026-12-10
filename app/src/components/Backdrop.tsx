import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Line, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';
import { colors } from '../theme';

/** Dark grid + scanlines + soft neon glows. Purely decorative, non-interactive. */
export const Backdrop = React.memo(function Backdrop() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id="grid" width={32} height={32} patternUnits="userSpaceOnUse">
            <Line x1={0} y1={0} x2={32} y2={0} stroke={colors.cyan} strokeOpacity={0.05} strokeWidth={1} />
            <Line x1={0} y1={0} x2={0} y2={32} stroke={colors.cyan} strokeOpacity={0.05} strokeWidth={1} />
          </Pattern>
          <Pattern id="scan" width={4} height={4} patternUnits="userSpaceOnUse">
            <Rect x={0} y={0} width={4} height={1} fill="#FFFFFF" fillOpacity={0.018} />
          </Pattern>
          <RadialGradient id="glowC" cx="15%" cy="0%" r="70%">
            <Stop offset="0" stopColor={colors.cyan} stopOpacity={0.13} />
            <Stop offset="1" stopColor={colors.cyan} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="glowM" cx="100%" cy="100%" r="70%">
            <Stop offset="0" stopColor={colors.magenta} stopOpacity={0.1} />
            <Stop offset="1" stopColor={colors.magenta} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={colors.bg} />
        <Rect width="100%" height="100%" fill="url(#glowC)" />
        <Rect width="100%" height="100%" fill="url(#glowM)" />
        <Rect width="100%" height="100%" fill="url(#grid)" />
        <Rect width="100%" height="100%" fill="url(#scan)" />
      </Svg>
    </View>
  );
});
