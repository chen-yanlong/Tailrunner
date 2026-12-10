import React from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Panel } from '../components/Panel';
import { Screen } from '../components/Screen';
import { T } from '../components/T';
import { TopBar } from '../components/TopBar';
import { API_URL, APP_VERSION, LINKS } from '../config';
import { useI18n } from '../i18n';
import { deviceModel } from '../lib/device';
import { RULES } from '../lib/rules';
import { alpha, colors, radius, severityColor } from '../theme';


export default function About() {
  const { t } = useI18n();
  return (
    <Screen>
      <View style={{ paddingHorizontal: 16 }}>
        <TopBar title={t('about.title')} />
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <T variant="title">{t('about.rulesTitle')}</T>
        <T variant="body" color={colors.textDim}>
          {t('about.intro')}
        </T>

        <Panel padded={false} style={{ overflow: 'hidden' }}>
          <View style={[styles.row, styles.headRow]}>
            <T variant="label" style={{ flex: 1 }}>
              {t('about.colRule')}
            </T>
            <T variant="label" style={styles.pts}>
              {t('about.colPenalty')}
            </T>
          </View>
          {RULES.map((r, i) => {
            const c = severityColor[r.severity];
            return (
              <View key={r.code} style={[styles.row, i % 2 === 1 && { backgroundColor: alpha(colors.panelHi, 0.6) }]}>
                <View style={[styles.sevDot, { backgroundColor: c }]} />
                <View style={{ flex: 1, gap: 2 }}>
                  <T variant="body">{t(`rules.${r.code}`)}</T>
                  <T variant="monoSmall" color={colors.textMute} latin>
                    {r.code}
                  </T>
                </View>
                <T variant="mono" weight="bold" color={c} style={styles.pts}>
                  −{r.penalty}
                </T>
              </View>
            );
          })}
        </Panel>

        <View style={styles.levels}>
          {(['safe', 'caution', 'danger', 'unknown'] as const).map((lv) => (
            <View key={lv} style={[styles.level, { borderColor: alpha(colors[lv], 0.5) }]}>
              <T variant="label" color={colors[lv]}>
                {t(`level.${lv}`)}
              </T>
              <T variant="monoSmall" latin>
                {lv === 'safe' ? '≥75' : lv === 'caution' ? '50–74' : lv === 'danger' ? '<50' : 'n/a'}
              </T>
            </View>
          ))}
        </View>

        <T variant="small">{t('about.verified')}</T>
        <T variant="small">{t('about.walletScore')}</T>

        <Panel accent={colors.safe} brackets style={{ gap: 6 }}>
          <T variant="h2" color={colors.safe}>
            {t('about.privacyTitle')}
          </T>
          <T variant="small" color={colors.text}>
            {t('about.privacyBody')}
          </T>
        </Panel>

        <View style={{ gap: 12 }}>
          <LinkRow label={t('about.terms')} url={LINKS.terms} />
          <LinkRow label={t('about.privacy')} url={LINKS.privacy} />
          <LinkRow label={t('about.dataBy')} url={LINKS.coingecko} />
        </View>

        <View style={{ gap: 2, alignItems: 'center', marginTop: 8 }}>
          <T variant="monoSmall" latin color={colors.cyan}>
            TAILRUNNER
          </T>
          <T variant="monoSmall">{t('about.version', { v: APP_VERSION })}</T>
          <T variant="monoSmall" color={colors.textMute}>
            {t('about.device', { model: deviceModel() || '—' })}
          </T>
          <T variant="monoSmall" color={colors.textMute}>
            {t('about.api', { api: API_URL ?? 'mock' })}
          </T>
          <T variant="small" color={colors.textMute} align="center" style={{ marginTop: 6 }}>
            {t('token.notAdvice')}
          </T>
        </View>
      </ScrollView>
    </Screen>
  );
}

function LinkRow({ label, url }: { label: string; url: string }) {
  return (
    <Pressable onPress={() => Linking.openURL(url)} accessibilityRole="link" style={({ pressed }) => [styles.link, pressed && { opacity: 0.7 }]}>
      <T variant="body" color={colors.cyan} style={{ flex: 1 }}>
        {label}
      </T>
      <T variant="mono" color={colors.cyan}>
        ↗
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, gap: 16, paddingBottom: 40 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
  headRow: { borderBottomWidth: 1, borderBottomColor: colors.border },
  pts: { width: 44, textAlign: 'right' },
  sevDot: { width: 6, height: 6, borderRadius: 3 },
  levels: { flexDirection: 'row', gap: 8 },
  level: { flex: 1, borderWidth: 1, borderRadius: radius.s, alignItems: 'center', paddingVertical: 8, gap: 2 },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.m,
    padding: 14,
    minHeight: 48,
  },
});
