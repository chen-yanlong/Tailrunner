import * as Sharing from 'expo-sharing';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { FlatList, type HostInstance, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { api } from '../../api/client';
import type { Level, TokenSummary, WalletReport } from '../../api/types';
import { Badge } from '../../components/Badge';
import { DemoBanner } from '../../components/DemoBanner';
import { ErrorState } from '../../components/ErrorState';
import { NeonButton } from '../../components/NeonButton';
import { Panel } from '../../components/Panel';
import { ScoreRing } from '../../components/ScoreRing';
import { Screen } from '../../components/Screen';
import { SkeletonRow } from '../../components/Skeleton';
import { SkrCard } from '../../components/SkrCard';
import { T } from '../../components/T';
import { TerminalLog } from '../../components/TerminalLog';
import { TokenRow } from '../../components/TokenRow';
import { TopBar } from '../../components/TopBar';
import { useI18n } from '../../i18n';
import { shortAddress } from '../../lib/address';
import { isSeekerDevice } from '../../lib/device';
import { formatUsd } from '../../lib/format';
import { truncateSignature } from '../../lib/proof';
import { filterTokens, type LevelFilter, sortTokens } from '../../lib/sort';
import { useAsync } from '../../lib/useAsync';
import { alpha, colors, gradeColor, levelColor, radius } from '../../theme';
import { MwaError } from '../../wallet/mwa';
import { type Proof, useWallet } from '../../wallet/WalletContext';

const SKR_MINT = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3';
const seeker = isSeekerDevice();
const FILTERS: LevelFilter[] = ['all', 'danger', 'caution', 'unknown', 'safe'];

export default function WalletScreen() {
  const { address } = useLocalSearchParams<{ address: string }>();
  const { t } = useI18n();
  const { data, error, loading, refreshing, reload } = useAsync(() => api.wallet(address), [address]);
  const [filter, setFilter] = useState<LevelFilter>('all');

  const tokens = useMemo(() => (data ? filterTokens(sortTokens(data.tokens), filter) : []), [data, filter]);
  const openToken = (tk: TokenSummary) =>
    router.push({ pathname: '/token/[mint]', params: data?.dataMode === 'demo' ? { mint: tk.mint, demo: '1' } : { mint: tk.mint } });

  return (
    <Screen>
      <View style={styles.pad}>
        <TopBar title={`${t('scan.title')} · ${shortAddress(address)}`} />
      </View>
      {loading && !data ? (
        <View style={[styles.pad, { gap: 8 }]}>
          <Panel brackets>
            <TerminalLog
              lines={[t('scan.booting'), t('scan.fetching', { addr: shortAddress(address) }), t('scan.analyzing'), t('scan.scoring')]}
            />
          </Panel>
          {[0, 1, 2, 3, 4].map((i) => (
            <SkeletonRow key={i} />
          ))}
        </View>
      ) : error && !data ? (
        <View style={styles.pad}>
          <ErrorState error={error} onRetry={() => reload('hard')} />
        </View>
      ) : data ? (
        <FlatList
          data={tokens}
          keyExtractor={(x) => x.mint}
          renderItem={({ item }) => <TokenRow token={item} onPress={() => openToken(item)} />}
          ItemSeparatorComponent={Sep}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => reload('refresh')}
              colors={[colors.cyan]}
              progressBackgroundColor={colors.panelHi}
            />
          }
          ListHeaderComponent={<Header data={data} filter={filter} setFilter={setFilter} refreshError={error} />}
          ListEmptyComponent={
            data.tokens.length === 0 ? (
              <Panel style={{ alignItems: 'center', gap: 6, paddingVertical: 28 }}>
                <T variant="mono" color={colors.cyan}>
                  {'> 0 tokens'}
                </T>
                <T variant="h2">{t('scan.emptyTitle')}</T>
                <T variant="small" align="center">
                  {t('scan.emptyBody')}
                </T>
              </Panel>
            ) : undefined
          }
          ListFooterComponent={<Footer data={data} />}
        />
      ) : null}
    </Screen>
  );
}

const Sep = () => <View style={{ height: 8 }} />;

function Header({
  data,
  filter,
  setFilter,
  refreshError,
}: {
  data: WalletReport;
  filter: LevelFilter;
  setFilter: (f: LevelFilter) => void;
  refreshError: import('../../api/client').ApiError | null;
}) {
  const { t, lang } = useI18n();
  const { session, busy, signProof } = useWallet();
  const [proof, setProof] = useState<Proof | null>(null);
  const [signErr, setSignErr] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const cardRef = useRef<HostInstance>(null);
  const s = data.summary;
  // Tiny exposure (< $1 or < 5% of the wallet) shouldn't scream red on an A-grade wallet.
  const riskShare = s.totalUsd > 0 ? s.riskyUsd / s.totalUsd : 0;
  const riskColor = s.riskyUsd <= 0 ? colors.safe : s.riskyUsd < 1 || riskShare < 0.05 ? colors.caution : colors.danger;
  const gc = gradeColor(data.grade);
  const isMine = !!session && session.address === data.address;
  const holdsSkr = data.tokens.some((x) => x.mint === SKR_MINT);
  const showSkr = seeker || data.seeker.hasSGT || holdsSkr;

  const onSign = async () => {
    setSignErr(null);
    try {
      setProof(await signProof({ address: data.address, score: data.score, grade: data.grade }));
    } catch (e) {
      const m = e instanceof MwaError ? e : new MwaError('other', String(e));
      setSignErr(m.kind === 'declined' ? t('wallet.declined') : m.kind === 'noWallet' ? t('wallet.noWalletTitle') : t('wallet.error', { msg: m.message }));
    }
  };

  const onShare = async () => {
    setSharing(true);
    try {
      const uri = await captureRef(cardRef as Parameters<typeof captureRef>[0], { format: 'png', quality: 1, result: 'tmpfile' });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'TAILRUNNER' });
      }
    } catch {
      // user dismissed or capture failed — nothing to do
    } finally {
      setSharing(false);
    }
  };

  const counts: { level: Level; n: number }[] = [
    { level: 'danger', n: s.dangerCount },
    { level: 'caution', n: s.cautionCount },
    { level: 'unknown', n: s.unknownCount },
    { level: 'safe', n: Math.max(0, s.analyzedCount - s.dangerCount - s.cautionCount - s.unknownCount) },
  ];

  return (
    <View style={{ gap: 14, marginBottom: 12 }}>
      {data.dataMode === 'demo' ? <DemoBanner /> : null}
      {refreshError ? (
        <T variant="small" color={colors.caution}>
          {t(`errors.${refreshError.kind}`)}
        </T>
      ) : null}

      {/* Capturable result card (shared as PNG) */}
      <View ref={cardRef} collapsable={false} style={styles.capture}>
        <Panel brackets accent={gc} style={{ gap: 14 }}>
          <View style={styles.cardTop}>
            <T variant="label" color={colors.cyan} latin>
              TAILRUNNER // {t('scan.title')}
            </T>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {seeker ? <Badge label="◆ SEEKER" color={colors.magenta} /> : null}
              {data.seeker.hasSGT ? <Badge label={`◆ ${t('scan.sgt')}`} color={colors.magenta} /> : null}
            </View>
          </View>
          <View style={styles.scoreRow}>
            <ScoreRing score={data.score} color={gc} center={data.grade ?? '?'} caption={data.score != null ? `${data.score}/100` : '—'} />
            <View style={{ flex: 1, gap: 4 }}>
              <T variant="monoBig" latin color={riskColor} adjustsFontSizeToFit numberOfLines={1}>
                {formatUsd(s.riskyUsd, { compact: true })}
              </T>
              <T variant="h2" color={riskColor}>
                {t('scan.atRisk')}
              </T>
              <T variant="small">
                {t('scan.total')} <T variant="monoSmall" color={colors.text}>{formatUsd(s.totalUsd, { compact: true })}</T>
              </T>
              <T variant="small" color={colors.textMute}>
                {t('scan.atRiskHint')}
              </T>
            </View>
          </View>
          <View style={styles.counts}>
            {counts.map((c) => (
              <View key={c.level} style={[styles.count, { borderColor: alpha(levelColor[c.level], 0.35) }]}>
                <T variant="monoBig" latin color={levelColor[c.level]} style={{ fontSize: 22, lineHeight: 26 }}>
                  {c.n}
                </T>
                <T variant="label" color={levelColor[c.level]} style={{ fontSize: lang === 'zh' ? 12 : 10 }}>
                  {t(`level.${c.level}`)}
                </T>
              </View>
            ))}
          </View>
          {proof ? (
            <View style={[styles.proof, { borderColor: alpha(proof.verified ? colors.safe : colors.danger, 0.5) }]}>
              <T variant="label" color={colors.textDim}>
                {t('scan.proofTitle')} · {new Date(proof.ts).toISOString().replace('T', ' ').slice(0, 19)}Z
              </T>
              <T variant="monoSmall" latin color={colors.text} selectable>
                sig {truncateSignature(proof.signature, 10)}
              </T>
              <T variant="small" color={proof.verified ? colors.safe : colors.danger}>
                {proof.verified ? t('scan.proofVerified') : t('scan.proofFailed')}
              </T>
            </View>
          ) : null}
          <View style={styles.cardFoot}>
            <T variant="monoSmall" latin numberOfLines={1} style={{ flex: 1 }}>
              {shortAddress(data.address, 6, 6)}
            </T>
            <T variant="monoSmall" color={colors.textMute}>
              {t('home.dataBy')}
            </T>
          </View>
        </Panel>
      </View>

      <View style={styles.actions}>
        {isMine ? (
          <NeonButton
            label={busy ? t('scan.signing') : t('scan.signProof')}
            loading={busy}
            onPress={onSign}
            kind="secondary"
            color={colors.magenta}
            compact
            style={{ flex: 1 }}
          />
        ) : null}
        <NeonButton label={t('scan.share')} onPress={onShare} loading={sharing} kind="secondary" color={colors.cyan} compact style={{ flex: 1 }} />
      </View>
      {signErr ? (
        <T variant="small" color={colors.caution}>
          {signErr}
        </T>
      ) : null}

      {showSkr ? <SkrCard /> : null}

      {data.tokens.length > 0 ? (
        <>
          <View style={styles.listHead}>
            <T variant="label">
              {t('scan.tokens')} · {data.tokens.length}
            </T>
            <T variant="monoSmall" color={colors.textMute}>
              {t('scan.pullHint')}
            </T>
          </View>
          <View style={styles.filters}>
            {FILTERS.map((f) => {
              const active = f === filter;
              const c = f === 'all' ? colors.cyan : levelColor[f];
              return (
                <Pressable
                  key={f}
                  onPress={() => setFilter(f)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[styles.filter, { borderColor: active ? c : colors.border, backgroundColor: active ? alpha(c, 0.14) : 'transparent' }]}
                >
                  <T variant="label" color={active ? c : colors.textDim}>
                    {f === 'all' ? t('scan.filterAll') : t(`level.${f}`)}
                  </T>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}
    </View>
  );
}

function Footer({ data }: { data: WalletReport }) {
  const { t } = useI18n();
  return (
    <View style={{ gap: 8, marginTop: 16, alignItems: 'center' }}>
      {data.summary.skippedCount > 0 ? (
        <T variant="small" align="center">
          {t('scan.skipped', { n: data.summary.skippedCount })}
        </T>
      ) : null}
      <T variant="monoSmall" color={colors.textMute} align="center">
        {t('scan.updated', { time: new Date(data.generatedAt).toLocaleTimeString() })} · {t('home.dataBy')}
      </T>
      <T variant="small" color={colors.textMute} align="center">
        {t('token.notAdvice')}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 16 },
  list: { paddingHorizontal: 16, paddingBottom: 32 },
  capture: { backgroundColor: colors.bg, borderRadius: radius.m },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  counts: { flexDirection: 'row', gap: 8 },
  count: { flex: 1, alignItems: 'center', borderWidth: 1, borderRadius: radius.s, paddingVertical: 8, gap: 2 },
  proof: { borderWidth: 1, borderRadius: radius.s, padding: 10, gap: 3, backgroundColor: alpha(colors.bg, 0.5) },
  cardFoot: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 },
  actions: { flexDirection: 'row', gap: 10 },
  listHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  filter: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, minHeight: 32, justifyContent: 'center' },
});
