import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { colors } from '../theme';
import { T } from './T';

/** Reveals terminal lines one by one with a blinking cursor — used while a scan is running. */
export function TerminalLog({ lines, interval = 450 }: { lines: string[]; interval?: number }) {
  const [shown, setShown] = useState(1);
  const blink = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (shown >= lines.length) return;
    const id = setTimeout(() => setShown((n) => n + 1), interval);
    return () => clearTimeout(id);
  }, [shown, lines.length, interval]);
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(blink, { toValue: 0, duration: 450, useNativeDriver: true }),
        Animated.timing(blink, { toValue: 1, duration: 450, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [blink]);
  return (
    <View style={styles.box} accessibilityLiveRegion="polite">
      {lines.slice(0, shown).map((l, i) => (
        <T key={i} variant="monoSmall" color={i === shown - 1 ? colors.cyan : colors.textDim}>
          {l}
        </T>
      ))}
      <Animated.View style={[styles.cursor, { opacity: blink }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 4, paddingVertical: 8 },
  cursor: { width: 8, height: 14, backgroundColor: colors.cyan, marginTop: 2 },
});
