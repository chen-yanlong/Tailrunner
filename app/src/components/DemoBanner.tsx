import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useI18n } from '../i18n';
import { alpha, colors, radius } from '../theme';
import { T } from './T';

export function DemoBanner() {
  const { t } = useI18n();
  return (
    <View style={styles.box} accessibilityRole="alert">
      <T variant="label" color={colors.onAccent} style={styles.tag}>
        {t('scan.demoBanner')}
      </T>
      <T variant="small" color={colors.caution} style={{ flex: 1 }}>
        {t('scan.demoBannerBody')}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: alpha(colors.caution, 0.6),
    backgroundColor: alpha(colors.caution, 0.08),
    borderRadius: radius.m,
    padding: 10,
  },
  tag: { backgroundColor: colors.caution, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' },
});
