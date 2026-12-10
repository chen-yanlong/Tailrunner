import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { ApiError } from '../api/client';
import { useI18n } from '../i18n';
import { colors } from '../theme';
import { NeonButton } from './NeonButton';
import { Panel } from './Panel';
import { T } from './T';

export function ErrorState({ error, onRetry }: { error: ApiError; onRetry?: () => void }) {
  const { t } = useI18n();
  const color = error.kind === 'rateLimited' ? colors.caution : colors.danger;
  return (
    <Panel accent={color} brackets style={styles.box}>
      <T variant="label" color={color}>
        {`> ERR ${error.status ?? ''} ${error.code ?? error.kind.toUpperCase()}`.trim()}
      </T>
      <T variant="h2">{t('errors.title')}</T>
      <T variant="body" color={colors.textDim}>
        {t(`errors.${error.kind}`)}
      </T>
      {onRetry && error.kind !== 'invalidAddress' ? (
        <View style={{ marginTop: 8 }}>
          <NeonButton label={t('common.retry')} onPress={onRetry} kind="secondary" color={color} compact />
        </View>
      ) : null}
    </Panel>
  );
}

const styles = StyleSheet.create({ box: { gap: 8 } });
