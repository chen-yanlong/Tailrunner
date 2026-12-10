import en from '../i18n/en';
import zh from '../i18n/zh';
import { langFromLocale, translate } from '../i18n';
import { RULES } from '../lib/rules';

function keys(o: object, prefix = ''): string[] {
  return Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' && v ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`]));
}

describe('i18n', () => {
  it('en and zh have identical keys', () => {
    expect(keys(zh).sort()).toEqual(keys(en).sort());
  });
  it('no empty strings; placeholders match', () => {
    for (const k of keys(en)) {
      const a = translate(en, k);
      const b = translate(zh, k);
      expect(a.length).toBeGreaterThan(0);
      expect(b.length).toBeGreaterThan(0);
      const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
      expect(ph(b)).toEqual(ph(a));
    }
  });
  it('covers every rule and flag code', () => {
    for (const r of RULES) {
      expect(translate(en, `rules.${r.code}`)).not.toBe(`rules.${r.code}`);
      expect(translate(en, `flagShort.${r.code}`)).not.toBe(`flagShort.${r.code}`);
    }
    expect(translate(zh, 'flagShort.HONEYPOT')).toBe('疑似貔貅盤');
  });
  it('interpolates and falls back', () => {
    expect(translate(en, 'scan.skipped', { n: 3 })).toContain('+3');
    expect(translate(en, 'nope.missing')).toBe('nope.missing');
  });
  it('detects zh locales', () => {
    expect(langFromLocale('zh-TW')).toBe('zh');
    expect(langFromLocale('zh-Hant-TW')).toBe('zh');
    expect(langFromLocale('en-US')).toBe('en');
    expect(langFromLocale(undefined)).toBe('en');
  });
});
