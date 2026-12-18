import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_USD_RATE,
  formatCompactCurrencyValue,
  formatCurrencyValue,
} from '../utils/formatters';
import { PreferencesContext } from './usePreferences';

const LANGUAGE_STORAGE_KEY = 'lotbind_language';
const THEME_STORAGE_KEY = 'foliodesk_theme';
const CURRENCY_STORAGE_KEY = 'foliodesk_currency';
const USD_RATE_STORAGE_KEY = 'foliodesk_usd_rate';

const VALID_THEMES = new Set(['light', 'dark', 'system']);
const VALID_CURRENCIES = new Set(['INR', 'USD']);

function readStoredTheme() {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    return VALID_THEMES.has(val) ? val : 'light';
  } catch {
    return 'light';
  }
}

function readStoredCurrency() {
  try {
    const val = localStorage.getItem(CURRENCY_STORAGE_KEY);
    return VALID_CURRENCIES.has(val) ? val : 'INR';
  } catch {
    return 'INR';
  }
}

function readStoredUsdRate() {
  try {
    const raw = localStorage.getItem(USD_RATE_STORAGE_KEY);
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_USD_RATE;
  } catch {
    return DEFAULT_USD_RATE;
  }
}

function getSystemDarkPreference() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function applyThemeToDocument(theme, systemDark) {
  if (typeof document === 'undefined') return 'light';
  const isDark = theme === 'dark' || (theme === 'system' && systemDark);
  const root = document.documentElement;
  root.classList.toggle('dark', isDark);
  root.style.colorScheme = isDark ? 'dark' : 'light';
  return isDark ? 'dark' : 'light';
}

export function PreferencesProvider({ children }) {
  const [language, setLanguage] = useState(() => {
    try {
      return localStorage.getItem(LANGUAGE_STORAGE_KEY) === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });
  useEffect(() => {
    document.documentElement.lang = language;
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // The selection still applies in this tab when storage is disabled.
    }
  }, [language]);

  const [theme, setThemeState] = useState(() => readStoredTheme());
  const [systemDark, setSystemDark] = useState(() => getSystemDarkPreference());
  const [currency, setCurrencyState] = useState(() => readStoredCurrency());
  const [usdRate, setUsdRateState] = useState(() => readStoredUsdRate());

  const resolvedTheme = theme === 'dark' || (theme === 'system' && systemDark) ? 'dark' : 'light';

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event) => {
      setSystemDark(event.matches);
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    applyThemeToDocument(theme, systemDark);
  }, [theme, systemDark]);

  const setTheme = useCallback((nextTheme) => {
    const safeTheme = VALID_THEMES.has(nextTheme) ? nextTheme : 'light';
    setThemeState(safeTheme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, safeTheme);
    } catch {
      // Ignore storage failures in restricted contexts.
    }
  }, []);

  const setCurrency = useCallback((nextCurrency) => {
    const safeCurrency = VALID_CURRENCIES.has(nextCurrency) ? nextCurrency : 'INR';
    setCurrencyState(safeCurrency);
    try {
      localStorage.setItem(CURRENCY_STORAGE_KEY, safeCurrency);
    } catch {
      // Ignore storage failures in restricted contexts.
    }
  }, []);

  const setUsdRate = useCallback((nextRate) => {
    const parsed = Number(nextRate);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    setUsdRateState(parsed);
    try {
      localStorage.setItem(USD_RATE_STORAGE_KEY, String(parsed));
    } catch {
      // Ignore storage failures in restricted contexts.
    }
  }, []);

  const formatCurrency = useCallback(
    (amountInInr) => formatCurrencyValue(amountInInr, currency, usdRate),
    [currency, usdRate]
  );

  const formatCompactCurrency = useCallback(
    (amountInInr) => formatCompactCurrencyValue(amountInInr, currency, usdRate),
    [currency, usdRate]
  );

  const value = useMemo(
    () => ({
      language,
      theme,
      resolvedTheme,
      setLanguage,
      setTheme,
      currency,
      setCurrency,
      usdRate,
      setUsdRate,
      formatCurrency,
      formatCompactCurrency,
    }),
    [
      language,
      theme,
      resolvedTheme,
      setTheme,
      currency,
      setCurrency,
      usdRate,
      setUsdRate,
      formatCurrency,
      formatCompactCurrency,
    ]
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}
