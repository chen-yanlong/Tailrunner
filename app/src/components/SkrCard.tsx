import React, { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { api } from '../api/client';
import type { SkrCard as Skr } from '../api/types';
import { LINKS } from '../config';
import { useI18n } from '../i18n';
import { formatInt, formatPct, formatUsd } from '../lib/format';
import { colors } from '../theme';
import { Panel } from './Panel';
import { T } from './T';
import { TokenIcon } from './TokenIcon';

/** Seeker token card (P1) — shown on Seeker devices, SGT holders, or wallets that hold SKR. */
export function SkrCard() {
  const { t } = useI18n();
  const [skr, setSkr] = useState<Skr | null>(null);
  useEffect(() => {
    let alive = true;
    api
      .skr()
      .then((s) => alive && setSkr(s))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  if (!skr) return null;
  const up = (skr.change24hPct ?? 0) >= 0;
  return (
    <Pressable onPress={() => Linking.openURL(LINKS.geckoTerminalToken(skr.mint))} accessibilityRole="link">
      <Panel accent={colors.magenta} brackets style={{ gap: 12 }}>
        <View style={styles.head}>
          <TokenIcon uri={skr.imageUrl} symbol="SKR" color={colors.magenta} size={36} />
          <View style={{ flex: 1 }}>
            <T variant="label" color={colors.magenta}>
              {t('skr.title')}
            </T>
            <T variant="monoBig" latin style={{ fontSize: 22, lineHeight: 28 }}>
              {formatUsd(skr.usdPrice)}{' '}
              <T variant="mono" color={up ? colors.safe : colors.danger}>
                {formatPct(skr.change24hPct)}
              </T>
            </T>
          </View>
        </View>
        <View style={styles.stats}>
          <Stat label={t('skr.liquidity')} value={formatUsd(skr.liquidityUsd, { compact: true })} />
          <Stat label={t('skr.holders')} value={formatInt(skr.holders)} />
          <Stat label="MCAP" value={formatUsd(skr.marketCapUsd, { compact: true })} />
        </View>
        {skr.pools.length > 0 ? (
          <View style={{ gap: 4 }}>
            <T variant="label">{t('skr.pools')}</T>
            {skr.pools.slice(0, 3).map((p) => (
              <View key={p.address} style={styles.pool}>
                <T variant="monoSmall" latin color={colors.text} style={{ flex: 1 }} numberOfLines={1}>
                  {p.name} <T variant="monoSmall">· {p.dex ?? '—'}</T>
                </T>
                <T variant="monoSmall">{formatUsd(p.liquidityUsd, { compact: true })}</T>
              </View>
            ))}
          </View>
        ) : null}
      </Panel>
    </Pressable>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <T variant="label">{label}</T>
      <T variant="mono" latin>
        {value}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stats: { flexDirection: 'row', gap: 8 },
  pool: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
});
