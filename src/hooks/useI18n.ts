'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { getI18n, Locale } from '@/i18n';

const subscribe = (onChange: () => void) => getI18n().onChange(onChange);
const getClientLocale = () => getI18n().getLocale();
const getServerLocale = (): Locale => 'pt-BR';

export function useI18n() {
  const i18n = getI18n();
  const locale = useSyncExternalStore(subscribe, getClientLocale, getServerLocale);
  const setLocale = useCallback((newLocale: Locale) => i18n.setLocale(newLocale), [i18n]);
  const t = useCallback((key: string) => i18n.t(key, locale), [i18n, locale]);

  return { t, locale, setLocale, getLocaleName: i18n.getLocaleName.bind(i18n), getAvailableLocales: i18n.getAvailableLocales.bind(i18n) };
}
