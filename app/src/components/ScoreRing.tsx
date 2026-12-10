import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { alpha, colors } from '../theme';
import { T } from './T';

type Props = { score: number | null; color: string; size?: number; center: string; caption?: string; centerColor?: string };

/** Circular gauge: arc length = score/100, with tick marks for the cyber HUD look. */
export function ScoreRing({ score, color, size = 148, center, caption, centerColor }: Props) {
  const stroke = Math.round(size * 0.075);
  const r = (size - stroke) / 2 - 6;
  const c = 2 * Math.PI * r;
  const pct = score == null ? 0 : Math.max(0, Math.min(100, score)) / 100;
  const ticks = Array.from({ length: 40 }, (_, i) => i);
  return (
    <View style={{ width: size, height: size }} accessible accessibilityLabel={`${center} ${caption ?? ''} ${score ?? ''}`}>
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity={1} />
            <Stop offset="1" stopColor={color} stopOpacity={0.55} />
          </LinearGradient>
        </Defs>
        {ticks.map((i) => {
          const a = (i / ticks.length) * Math.PI * 2;
          const r1 = size / 2 - 1;
          const r0 = r1 - (i % 5 === 0 ? 5 : 3);
          return (
            <Circle
              key={i}
              cx={size / 2 + Math.cos(a) * ((r0 + r1) / 2)}
              cy={size / 2 + Math.sin(a) * ((r0 + r1) / 2)}
              r={i % 5 === 0 ? 1.3 : 0.8}
              fill={alpha(colors.textDim, 0.5)}
            />
          );
        })}
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={alpha(color, 0.14)} strokeWidth={stroke} fill="none" />
        {/* soft glow underlay */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={alpha(color, 0.25)}
          strokeWidth={stroke + 6}
          strokeDasharray={`${c * pct} ${c}`}
          strokeLinecap="round"
          fill="none"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="url(#ring)"
          strokeWidth={stroke}
          strokeDasharray={`${c * pct} ${c}`}
          strokeLinecap="round"
          fill="none"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <T variant="monoBig" latin color={centerColor ?? color} style={{ fontSize: size * 0.3, lineHeight: size * 0.36 }}>
          {center}
        </T>
        {caption ? (
          <T variant="monoSmall" color={colors.textDim}>
            {caption}
          </T>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center' } });
