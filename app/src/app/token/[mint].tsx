import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { api, demoApi } from '../../api/client';
import type { TokenReport } from '../../api/types';
import { DemoBanner } from '../../components/DemoBanner';
import { ErrorState } from '../../components/ErrorState';
import { FlagCard } from '../../components/FlagCard';
import { LevelChip } from '../../components/LevelChip';
import { Panel } from '../../components/Panel';
import { ScoreRing } from '../../components/ScoreRing';
import { Screen } from '../../components/Screen';
import { SkeletonBlock } from '../../components/Skeleton';
import { T } from '../../components/T';
import { TerminalLog } from '../../components/TerminalLog';
import { TokenIcon } from '../../components/TokenIcon';
import { TopBar } from '../../components/TopBar';
import { LINKS } from '../../config';
import { useI18n } from '../../i18n';
import { shortAddress } from '../../lib/address';
import { formatAge, formatInt, formatPct, formatUsd } from '../../lib/format';
import { useAsync } from '../../lib/useAsync';
import { alpha, colors, levelColor, radius } from '../../theme';

export default function TokenScreen() {
  const { mint, demo } = useLocalSearchParams<{ mint: string; demo?: string }>();
  const { t } = useI18n();
  // Tokens opened from the demo wallet use the bundled sample reports (their mints may not exist on-chain).
  const { data, error, loading, reload } = useAsync(() => (demo === '1' ? demoApi : api).token(mint), [mint, demo]);
  return (
    <Screen>
      <View style={{ paddingHorizontal: 16 }}>
        <TopBar title={`${t('token.title')} · ${data?.symbol ?? shortAddress(mint)}`} />
      </View>
      {loading && !data ? (
        <View style={{ padding: 16, gap: 12 }}>
          <Panel brackets>
            <TerminalLog lines={[`> GET /v1/token/${shortAddress(mint)}`, t('scan.analyzing'), t('scan.scoring')]} />
          </Panel>
          <SkeletonBlock height={120} />
          <SkeletonBlock height={80} />
          <SkeletonBlock height={80} />
        </View>
      ) : error && !data ? (
        <View style={{ padding: 16 }}>
          <ErrorState error={error} onRetry={() => reload('hard')} />
        </View>
      ) : data ? (
        <Report r={data} />
      ) : null}
    </Screen>
  );
}

function Report({ r }: { r: TokenReport }) {
  const { t, lang } = useI18n();
  const c = levelColor[r.level];
  const flags = r.flags.filter((f) => f.code !== 'VERIFIED_ASSET');
  const up = (r.change24hPct ?? 0) >= 0;
  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      {r.dataMode === 'demo' ? <DemoBanner /> : null}

      <Panel brackets accent={c} style={{ gap: 14 }}>
        <View style={styles.idRow}>
          <TokenIcon uri={r.imageUrl} symbol={r.symbol} color={c} size={48} />
          <View style={{ flex: 1 }}>
            <T variant="title" latin numberOfLines={1}>
              {r.symbol ?? t('scan.unknownToken')}
            </T>
            {r.name ? (
              <T variant="small" numberOfLines={1}>
                {r.name}
              </T>
            ) : null}
            <CopyAddress addr={r.mint} />
          </View>
        </View>
        <View style={styles.scoreRow}>
          <ScoreRing score={r.score} color={c} size={120} center={r.score == null ? '?' : String(r.score)} caption={t('token.riskScore')} />
          <View style={{ flex: 1, gap: 8 }}>
            <LevelChip level={r.level} big />
            <T variant="h2" color={c}>
              {t(`levelLong.${r.level}`)}
            </T>
            <T variant="monoSmall">
              {formatUsd(r.usdPrice)}{' '}
              <T variant="monoSmall" color={r.change24hPct == null ? colors.textDim : up ? colors.safe : colors.danger}>
                {formatPct(r.change24hPct)}
              </T>
            </T>
          </View>
        </View>
      </Panel>

      {r.verified ? (
        <View style={[styles.note, { borderColor: alpha(colors.safe, 0.5), backgroundColor: alpha(colors.safe, 0.07) }]}>
          <T variant="h2" color={colors.safe}>
            ✓
          </T>
          <T variant="small" color={colors.text} style={{ flex: 1 }}>
            {t('token.verifiedNote')}
          </T>
        </View>
      ) : null}

      <Section title={t('token.flags')}>
        {flags.length === 0 ? (
          <T variant="body" color={colors.safe}>
            {t('token.noFlags')}
          </T>
        ) : (
          flags.map((f) => <FlagCard key={f.code} flag={f} />)
        )}
      </Section>

      <Section title={t('token.metrics')}>
        <View style={styles.grid}>
          <Metric label={t('token.price')} value={formatUsd(r.usdPrice)} />
          <Metric
            label={t('token.change24h')}
            value={formatPct(r.change24hPct)}
            color={r.change24hPct == null ? undefined : up ? colors.safe : colors.danger}
          />
          <Metric label={t('token.liquidity')} value={formatUsd(r.liquidityUsd, { compact: true })} />
          <Metric label={t('token.volume24h')} value={formatUsd(r.volume24hUsd, { compact: true })} />
          <Metric label={t('token.mcap')} value={formatUsd(r.marketCapUsd, { compact: true })} />
          <Metric label={t('token.fdv')} value={formatUsd(r.fdvUsd, { compact: true })} />
          <Metric label={t('token.holders')} value={formatInt(r.holders?.count)} />
          <Metric label={t('token.top10')} value={r.holders?.top10Pct == null ? '—' : formatPct(r.holders.top10Pct, { signed: false })} />
          <Metric label={t('token.poolAge')} value={formatAge(r.topPool?.ageDays)} />
          <Metric label={t('token.gtScore')} value={r.gtScore == null ? '—' : `${Math.round(r.gtScore)}/100`} />
        </View>
        {r.topPool ? (
          <View style={styles.kv}>
            <T variant="label">{t('token.topPool')}</T>
            <View style={{ alignItems: 'flex-end', flexShrink: 1 }}>
              <T variant="monoSmall" latin color={colors.text} numberOfLines={1}>
                {r.topPool.name ?? '—'} · {r.topPool.dex ?? '—'}
              </T>
              <CopyAddress addr={r.topPool.address} />
            </View>
          </View>
        ) : null}
        <Authority label={t('token.mintAuthority')} value={r.authorities.mint} known={r.authorities.known} verified={r.verified} />
        <Authority label={t('token.freezeAuthority')} value={r.authorities.freeze} known={r.authorities.known} verified={r.verified} />
      </Section>

      <Panel accent={colors.cyan} style={{ gap: 8 }}>
        <T variant="label" color={colors.cyan}>
          {t('token.poweredBy')}
        </T>
        <Pressable onPress={() => Linking.openURL(LINKS.geckoTerminalToken(r.mint))} accessibilityRole="link" hitSlop={6}>
          <T variant="body" color={colors.cyan} style={{ textDecorationLine: 'underline' }}>
            {t('token.viewOnGT')}
          </T>
        </Pressable>
        <T variant="monoSmall" color={colors.textMute}>
          {new Date(r.generatedAt).toLocaleString(lang === 'zh' ? 'zh-TW' : 'en-US')}
        </T>
      </Panel>
      <T variant="small" color={colors.textMute} align="center">
        {t('token.notAdvice')}
      </T>
    </ScrollView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <View style={styles.secHead}>
        <T variant="label" color={colors.cyan}>
          {'//'}
        </T>
        <T variant="label">{title}</T>
        <View style={styles.secLine} />
      </View>
      {children}
    </View>
  );
}

function Metric({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.metric}>
      <T variant="label" numberOfLines={1}>
        {label}
      </T>
      <T variant="mono" latin color={color ?? colors.text} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </T>
    </View>
  );
}

function CopyAddress({ addr }: { addr: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  return (
    <Pressable
      onPress={async () => {
        await Clipboard.setStringAsync(addr).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      accessibilityRole="button"
      accessibilityLabel={`${t('common.copy')} ${addr}`}
      hitSlop={6}
    >
      <T variant="monoSmall" color={copied ? colors.safe : colors.textDim}>
        {shortAddress(addr, 4, 4)} {copied ? `✓ ${t('common.copied')}` : '⧉'}
      </T>
    </Pressable>
  );
}

function Authority({ label, value, known, verified }: { label: string; value: string | null; known: boolean; verified: boolean }) {
  const { t } = useI18n();
  const activeColor = verified ? colors.textDim : colors.danger;
  return (
    <View style={styles.kv}>
      <T variant="label">{label}</T>
      {!known ? (
        <T variant="monoSmall" color={colors.unknown}>
          {t('token.unreadable')}
        </T>
      ) : value == null ? (
        <T variant="small" color={colors.safe}>
          ✓ {t('token.renounced')}
        </T>
      ) : value === 'active' ? (
        <T variant="small" color={activeColor}>
          ▲ {t('token.active')}
        </T>
      ) : (
        <View style={{ alignItems: 'flex-end' }}>
          <T variant="small" color={activeColor}>
            ▲ {t('token.active')}
          </T>
          <CopyAddress addr={value} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, gap: 18, paddingBottom: 40 },
  idRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: radius.m, padding: 12 },
  secHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  secLine: { flex: 1, height: 1, backgroundColor: colors.border, marginLeft: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: {
    flexBasis: '46%',
    flexGrow: 1,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: alpha(colors.panel, 0.9),
    borderRadius: radius.s,
    padding: 10,
    gap: 4,
  },
  kv: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 10,
  },
});
