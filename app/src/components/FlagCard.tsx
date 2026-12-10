import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { Flag } from '../api/types';
import { useI18n } from '../i18n';
import { alpha, colors, radius, severityColor } from '../theme';
import { T } from './T';

export function FlagCard({ flag }: { flag: Flag }) {
  const { t, l } = useI18n();
  const c = flag.code === 'VERIFIED_ASSET' ? colors.safe : severityColor[flag.severity];
  return (
    <View style={[styles.card, { borderColor: alpha(c, 0.35), backgroundColor: alpha(c, 0.06) }]}>
      <View style={[styles.stripe, { backgroundColor: c }]} />
      <View style={styles.head}>
        <View style={[styles.sev, { backgroundColor: alpha(c, 0.18), borderColor: alpha(c, 0.6) }]}>
          <T variant="label" color={c}>
            {t(`severity.${flag.severity}`)}
          </T>
        </View>
        <T variant="h2" style={{ flex: 1 }} color={colors.text}>
          {l(flag.title)}
        </T>
        {flag.penalty > 0 ? (
          <T variant="monoSmall" weight="bold" color={c}>
            {t('token.penalty', { n: flag.penalty })}
          </T>
        ) : null}
      </View>
      <T variant="body" color={colors.textDim}>
        {l(flag.detail)}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.m, padding: 14, paddingLeft: 16, gap: 6, overflow: 'hidden' },
  stripe: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 3 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sev: { borderWidth: 1, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1 },
});
