import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { TokenSummary } from '../api/types';
import { useI18n } from '../i18n';
import { shortAddress } from '../lib/address';
import { formatAmount, formatUsd } from '../lib/format';
import { alpha, colors, levelColor, radius } from '../theme';
import { LevelChip } from './LevelChip';
import { T } from './T';
import { TokenIcon } from './TokenIcon';

export const TokenRow = React.memo(function TokenRow({ token, onPress }: { token: TokenSummary; onPress: () => void }) {
  const { t } = useI18n();
  const c = levelColor[token.level];
  const top = token.topFlags.find((f) => f !== 'VERIFIED_ASSET') ?? token.topFlags[0];
  const symbol = token.symbol ?? shortAddress(token.mint);
  return (
    <Pressable
      testID={`token-row-${token.mint}`}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${symbol}, ${t(`level.${token.level}`)}${top ? ', ' + t(`flagShort.${top}`) : ''}`}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: alpha(c, 0.08) }]}
    >
      <View style={[styles.stripe, { backgroundColor: c }]} />
      <TokenIcon uri={token.imageUrl} symbol={token.symbol} color={c} />
      <View style={styles.mid}>
        <View style={styles.line}>
          <T variant="h2" latin numberOfLines={1} style={{ flexShrink: 1 }}>
            {symbol}
          </T>
          <LevelChip level={token.level} score={token.score} />
        </View>
        <T variant="monoSmall" numberOfLines={1}>
          {formatAmount(token.amount)}
          <T variant="monoSmall" color={colors.textMute}>
            {' · '}
            {token.usdValue == null ? t('scan.noValue') : formatUsd(token.usdValue, { compact: true })}
          </T>
        </T>
        {top ? (
          <T variant="small" color={top === 'VERIFIED_ASSET' ? colors.textMute : c} numberOfLines={1}>
            {top === 'VERIFIED_ASSET' ? '✓ ' : '▲ '}
            {token.topFlags
              .filter((f) => f !== 'VERIFIED_ASSET' || token.topFlags.length === 1)
              .map((f) => t(`flagShort.${f}`))
              .join(' · ')}
          </T>
        ) : null}
      </View>
      <T variant="mono" color={colors.textMute}>
        {'›'}
      </T>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingRight: 12,
    paddingLeft: 14,
    borderRadius: radius.m,
    backgroundColor: alpha(colors.panel, 0.85),
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  stripe: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 3 },
  mid: { flex: 1, gap: 3 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'space-between' },
});
