import * as Clipboard from 'expo-clipboard';
import { Link, router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { Image, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, type TextInputInstance, View } from 'react-native';
import { Badge } from '../components/Badge';
import { NeonButton } from '../components/NeonButton';
import { Panel } from '../components/Panel';
import { Screen } from '../components/Screen';
import { T } from '../components/T';
import { LangToggle } from '../components/TopBar';
import { DEMO_WALLET, USE_MOCK } from '../config';
import { useI18n } from '../i18n';
import { isValidSolanaAddress, normalizeAddressInput, shortAddress } from '../lib/address';
import { isSeekerDevice } from '../lib/device';
import { alpha, colors, fonts, radius } from '../theme';
import { MwaError } from '../wallet/mwa';
import { useWallet } from '../wallet/WalletContext';

const seeker = isSeekerDevice();

export default function Home() {
  const { t } = useI18n();
  const { session, busy, connect, disconnect } = useWallet();
  const [input, setInput] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [mwaError, setMwaError] = useState<MwaError | null>(null);
  const inputRef = useRef<TextInputInstance>(null);

  const openWallet = (address: string) => router.push({ pathname: '/wallet/[address]', params: { address } });

  const onConnect = async () => {
    setMwaError(null);
    try {
      const s = await connect();
      openWallet(s.address);
    } catch (e) {
      setMwaError(e instanceof MwaError ? e : new MwaError('other', String(e)));
    }
  };

  const onScan = (raw = input) => {
    const a = normalizeAddressInput(raw);
    if (!isValidSolanaAddress(a)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    openWallet(a);
  };

  const onPaste = async () => {
    try {
      const s = await Clipboard.getStringAsync();
      if (s) {
        const a = normalizeAddressInput(s);
        setInput(a);
        setInvalid(a.length > 0 && !isValidSolanaAddress(a));
      }
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="height">
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.topRow}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {seeker ? <Badge label={`◆ ${t('home.seeker')}`} color={colors.magenta} /> : null}
              {USE_MOCK ? <Badge label={t('home.mockMode')} color={colors.caution} /> : null}
            </View>
            <LangToggle />
          </View>

          <View style={styles.hero}>
            <Image source={require('../../assets/splash-icon.png')} style={styles.mark} accessibilityIgnoresInvertColors />
            <T variant="display" latin style={styles.brand} accessibilityRole="header">
              TAILRUNNER
            </T>
            <View style={styles.rule} />
            <T variant="h2" align="center" color={colors.cyan}>
              {t('app.tagline')}
            </T>
            <T variant="small" align="center">
              {t('app.sub')}
            </T>
          </View>

          <Panel brackets style={{ gap: 12 }}>
            {session ? (
              <>
                <View style={styles.connected}>
                  <View style={styles.liveDot} />
                  <T variant="label" color={colors.safe}>
                    {t('home.connectedAs')}
                  </T>
                  <T variant="mono" latin selectable>
                    {shortAddress(session.address, 6, 6)}
                  </T>
                </View>
                <NeonButton label={t('home.scanMine')} onPress={() => openWallet(session.address)} />
                <NeonButton label={t('home.disconnect')} kind="ghost" color={colors.textDim} compact onPress={() => disconnect()} />
              </>
            ) : (
              <>
                <NeonButton label={busy ? t('home.connecting') : t('home.connect')} loading={busy} onPress={onConnect} />
                <T variant="small" align="center" color={colors.textMute}>
                  {t('home.connectHint')}
                </T>
              </>
            )}
            {mwaError ? (
              <View style={[styles.mwaErr, { borderColor: alpha(mwaError.kind === 'declined' ? colors.caution : colors.danger, 0.6) }]}>
                {mwaError.kind === 'noWallet' ? (
                  <>
                    <T variant="h2" color={colors.danger}>
                      {t('wallet.noWalletTitle')}
                    </T>
                    <T variant="small">{t('wallet.noWalletBody')}</T>
                    <NeonButton label={t('wallet.usePaste')} kind="secondary" compact onPress={() => inputRef.current?.focus()} />
                  </>
                ) : mwaError.kind === 'declined' ? (
                  <T variant="small" color={colors.caution}>
                    {t('wallet.declined')}
                  </T>
                ) : (
                  <T variant="small" color={colors.danger}>
                    {t('wallet.error', { msg: mwaError.message })}
                  </T>
                )}
              </View>
            ) : null}
          </Panel>

          <View style={styles.divider}>
            <View style={styles.line} />
            <T variant="label" color={colors.textMute}>
              {t('home.or')}
            </T>
            <View style={styles.line} />
          </View>

          <View style={{ gap: 10 }}>
            <View style={[styles.inputWrap, invalid && { borderColor: colors.danger }]}>
              <T variant="mono" color={colors.magenta}>
                {'>'}
              </T>
              <TextInput
                ref={inputRef}
                value={input}
                onChangeText={(s) => {
                  setInput(s);
                  if (invalid) setInvalid(false);
                }}
                onSubmitEditing={() => onScan()}
                placeholder={t('home.placeholder')}
                placeholderTextColor={colors.textMute}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                returnKeyType="search"
                style={styles.input}
                accessibilityLabel={t('home.placeholder')}
              />
              <Pressable onPress={onPaste} hitSlop={8} accessibilityRole="button" style={styles.pasteBtn}>
                <T variant="label" color={colors.cyan}>
                  {t('home.paste')}
                </T>
              </Pressable>
            </View>
            {invalid ? (
              <T variant="small" color={colors.danger} accessibilityLiveRegion="polite">
                {t('home.invalid')}
              </T>
            ) : null}
            <NeonButton label={t('home.scan')} kind="secondary" color={colors.cyan} onPress={() => onScan()} disabled={!input.trim()} />
            <NeonButton label={`⚡ ${t('home.demo')}`} kind="secondary" onPress={() => openWallet(DEMO_WALLET)} />
            <T variant="small" align="center" color={colors.textMute}>
              {t('home.demoHint')}
            </T>
          </View>

          <View style={styles.footer}>
            <T variant="monoSmall" color={colors.textMute}>
              {t('home.dataBy')}
            </T>
            <Link href="/about" asChild>
              <Pressable accessibilityRole="link" hitSlop={8}>
                <T variant="small" color={colors.cyan}>
                  {t('home.about')} →
                </T>
              </Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, gap: 20, flexGrow: 1 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hero: { alignItems: 'center', gap: 6, marginTop: 4 },
  mark: { width: 112, height: 112, marginBottom: -6 },
  brand: { textShadowColor: colors.cyan, textShadowRadius: 18, textShadowOffset: { width: 0, height: 0 }, letterSpacing: 4 },
  rule: { width: 64, height: 2, backgroundColor: colors.magenta, marginVertical: 6, borderRadius: 1 },
  connected: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center' },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.safe },
  mwaErr: { borderWidth: 1, borderRadius: radius.m, padding: 12, gap: 8, backgroundColor: alpha(colors.bg, 0.6) },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.borderHi,
    borderRadius: radius.m,
    backgroundColor: alpha(colors.panel, 0.95),
    paddingLeft: 14,
  },
  input: { flex: 1, color: colors.text, fontFamily: fonts.mono, fontSize: 14, paddingVertical: 14 },
  pasteBtn: { paddingHorizontal: 14, paddingVertical: 14 },
  footer: { marginTop: 'auto', alignItems: 'center', gap: 8, paddingTop: 12 },
});
