import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { L10n } from '../api/types';
import en, { type Dict } from './en';
import zh from './zh';

export type Lang = 'en' | 'zh';
export const dictionaries: Record<Lang, Dict> = { en, zh };
const STORAGE_KEY = 'tailrunner.lang';

export function langFromLocale(tag: string | null | undefined): Lang {
  return tag && tag.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

export function detectDeviceLang(): Lang {
  try {
    const loc = getLocales()[0];
    return langFromLocale(loc?.languageTag ?? loc?.languageCode);
  } catch {
    return 'en';
  }
}

/** Look up "a.b.c" in a dictionary and interpolate {vars}. Falls back to the key. */
export function translate(dict: Dict, key: string, vars?: Record<string, string | number>): string {
  const v = key.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), dict);
  if (typeof v !== 'string') return key;
  return vars ? v.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : v;
}

type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  toggle: () => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  /** Pick the right side of an API-localized string. */
  l: (s: L10n | null | undefined) => string;
  dict: Dict;
};

const I18nContext = createContext<Ctx | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(detectDeviceLang);
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((v) => {
        if (v === 'en' || v === 'zh') setLangState(v);
      })
      .catch(() => {});
  }, []);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    AsyncStorage.setItem(STORAGE_KEY, l).catch(() => {});
  }, []);
  const value = useMemo<Ctx>(() => {
    const dict = dictionaries[lang];
    return {
      lang,
      setLang,
      toggle: () => setLang(lang === 'en' ? 'zh' : 'en'),
      t: (key, vars) => translate(dict, key, vars),
      l: (s) => (s ? (lang === 'zh' ? s.zh || s.en : s.en || s.zh) : ''),
      dict,
    };
  }, [lang, setLang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): Ctx {
  const c = useContext(I18nContext);
  if (!c) throw new Error('useI18n outside I18nProvider');
  return c;
}
