import * as Haptics from 'expo-haptics';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { alpha, colors, radius } from '../theme';
import { T } from './T';

type Props = {
  label: string;
  onPress?: () => void;
  kind?: 'primary' | 'secondary' | 'ghost';
  color?: string;
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
  accessibilityHint?: string;
};

export function NeonButton({ label, onPress, kind = 'primary', color, loading, disabled, icon, style, compact, accessibilityHint }: Props) {
  const c = color ?? (kind === 'secondary' ? colors.magenta : colors.cyan);
  const isPrimary = kind === 'primary';
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.base,
        compact && styles.compact,
        isPrimary
          ? { backgroundColor: c, shadowColor: c }
          : kind === 'secondary'
            ? { borderColor: c, backgroundColor: alpha(c, 0.08) }
            : { borderColor: 'transparent', backgroundColor: 'transparent' },
        isPrimary && styles.glow,
        pressed && { opacity: 0.8, transform: [{ scale: 0.985 }] },
        off && { opacity: 0.5 },
        style,
      ]}
    >
      <View style={styles.row}>
        {loading ? <ActivityIndicator color={isPrimary ? colors.onAccent : c} size="small" /> : icon}
        <T variant="h2" color={isPrimary ? colors.onAccent : c} style={[compact && { fontSize: 14 }, { letterSpacing: 0.4 }]} numberOfLines={1}>
          {label}
        </T>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 52, borderRadius: radius.m, borderWidth: 1.5, borderColor: 'transparent', justifyContent: 'center', paddingHorizontal: 18 },
  compact: { minHeight: 44, paddingHorizontal: 14 },
  glow: { elevation: 8, shadowOpacity: 0.6, shadowRadius: 12, shadowOffset: { width: 0, height: 0 } },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
});
