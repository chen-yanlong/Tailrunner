import React, { useEffect, useRef } from 'react';
import { Animated, type DimensionValue, StyleSheet, View } from 'react-native';
import { colors, radius } from '../theme';

export function SkeletonBlock({ width = '100%', height = 14, style }: { width?: DimensionValue; height?: number; style?: object }) {
  const v = useRef(new Animated.Value(0.35)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 0.8, duration: 700, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.35, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  return <Animated.View style={[{ width, height, borderRadius: radius.s, backgroundColor: colors.panelHi, opacity: v }, style]} />;
}

export function SkeletonRow() {
  return (
    <View style={styles.row}>
      <SkeletonBlock width={40} height={40} style={{ borderRadius: 20 }} />
      <View style={{ flex: 1, gap: 8 }}>
        <SkeletonBlock width="45%" />
        <SkeletonBlock width="70%" height={10} />
      </View>
      <SkeletonBlock width={60} height={20} />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 } });
