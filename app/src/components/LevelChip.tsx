import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { Level } from '../api/types';
import { useI18n } from '../i18n';
import { alpha, levelColor } from '../theme';
import { T } from './T';

export function LevelChip({ level, score, big }: { level: Level; score?: number | null; big?: boolean }) {
  const { t } = useI18n();
  const c = levelColor[level];
  return (
    <View style={[styles.chip, big && styles.big, { borderColor: alpha(c, 0.7), backgroundColor: alpha(c, 0.12) }]}>
      <View style={[styles.dot, { backgroundColor: c, shadowColor: c }]} />
      <T variant="label" color={c} style={big ? { fontSize: 13 } : undefined}>
        {t(`level.${level}`)}
        {score != null ? ` ${score}` : ''}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' },
  big: { paddingHorizontal: 12, paddingVertical: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, elevation: 3 },
});
