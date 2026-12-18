import { useEffect } from 'react';
import { usePreferences } from '../context/usePreferences';
import { formatDate, formatEnumLabel, pluralize } from '../utils/formatters';
import hindi from './hi.json';

function translate(messages, message, values) {
  const text = messages && Object.hasOwn(messages, message) ? messages[message] : message;
  if (!values) return text;
  return text.replace(/\{(\w+)\}/g, (token, name) =>
    Object.hasOwn(values, name) ? values[name] : token
  );
}

function createLocale(language) {
  const isHindi = language === 'hi';
  const t = (message, values) => translate(isHindi ? hindi : null, message, values);
  const locale = isHindi ? 'hi-IN' : 'en-IN';
  const date = (options) => new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
  const full = date({ day: '2-digit', month: 'short', year: 'numeric' });
  const short = date({ day: '2-digit', month: 'short' });
  const monthYear = date({ month: 'short', year: '2-digit' });
  const month = date({ month: 'short', year: 'numeric' });

  return {
    t,
    locale,
    formatDate: (value) => formatDate(value, full),
    formatAxisDate: (value, multiYear) => formatDate(value, multiYear ? monthYear : short),
    formatMonth({ month: key, label }) {
      if (!isHindi || !key) return label;
      const parsed = new Date(`${key}-01T00:00:00Z`);
      return Number.isNaN(parsed.getTime()) ? label : month.format(parsed);
    },
    formatEnumLabel: (value) => t(formatEnumLabel(value)),
    pluralize: (count, noun) => isHindi
      ? `${Number(count) || 0} ${t(noun)}`
      : pluralize(count, noun),
  };
}

const locales = { en: createLocale('en'), hi: createLocale('hi') };

export function useLanguage() {
  const { language } = usePreferences();
  return locales[language];
}

export function usePageTitle(title) {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${title} — Lotbind`;
    return () => {
      document.title = previousTitle;
    };
  }, [title]);
}
