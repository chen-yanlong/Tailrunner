import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useI18n } from '../i18n';
import { alpha, colors, radius } from '../theme';
import { T } from './T';

export function LangToggle() {
  const { t, toggle, lang } = useI18n();
  return (
    <Pressable
      onPress={toggle}
      accessibilityRole="button"
      accessibilityLabel={lang === 'en' ? 'Switch to Traditional Chinese' : '切換為英文'}
      hitSlop={8}
      style={({ pressed }) => [styles.lang, pressed && { opacity: 0.7 }]}
    >
      <T variant="label" color={lang === 'en' ? colors.textMute : colors.cyan}>
        中
      </T>
      <T variant="label" color={colors.textMute}>
        /
      </T>
      <T variant="label" color={lang === 'en' ? colors.cyan : colors.textMute}>
        EN
      </T>
    </Pressable>
  );
}

export function TopBar({ title, right }: { title?: string; right?: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <View style={styles.bar}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
        hitSlop={10}
        style={({ pressed }) => [styles.back, pressed && { opacity: 0.7 }]}
      >
        <T variant="mono" color={colors.cyan}>
          {'<'}
        </T>
      </Pressable>
      <T variant="label" color={colors.textDim} style={{ flex: 1 }} numberOfLines={1}>
        {title}
      </T>
      {right ?? <LangToggle />}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  back: {
    width: 40,
    height: 40,
    borderRadius: radius.m,
    borderWidth: 1,
    borderColor: alpha(colors.cyan, 0.35),
    alignItems: 'center',
    justifyContent: 'center',
  },
  lang: {
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 10,
    height: 36,
    alignItems: 'center',
    borderRadius: radius.m,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
