const inrCurrencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const usdCurrencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export const DEFAULT_USD_RATE = 84.5;

export function formatCurrencyValue(amountInInr, currency = 'INR', usdRate = DEFAULT_USD_RATE) {
  const num = Number(amountInInr);
  if (currency === 'USD') {
    const safeRate = Number.isFinite(Number(usdRate)) && Number(usdRate) > 0 ? Number(usdRate) : DEFAULT_USD_RATE;
    return Number.isFinite(num) ? usdCurrencyFormatter.format(num / safeRate) : '$0.00';
  }
  return Number.isFinite(num) ? inrCurrencyFormatter.format(num) : '₹0.00';
}

export function formatCompactCurrencyValue(amountInInr, currency = 'INR', usdRate = DEFAULT_USD_RATE) {
  const num = Number(amountInInr);
  if (currency === 'USD') {
    if (!Number.isFinite(num)) return '$0';
    const safeRate = Number.isFinite(Number(usdRate)) && Number(usdRate) > 0 ? Number(usdRate) : DEFAULT_USD_RATE;
    const converted = num / safeRate;
    const abs = Math.abs(converted);
    const sign = converted < 0 ? '-' : '';
    const mag = Math.abs(converted);
    if (abs >= 1000000) {
      return `${sign}$${(mag / 1000000).toFixed(2).replace(/\.?0+$/, '')}M`;
    }
    if (abs >= 1000) {
      return `${sign}$${(mag / 1000).toFixed(1).replace(/\.0$/, '')}K`;
    }
    return `${sign}$${Math.round(mag)}`;
  }

  if (!Number.isFinite(num)) return '₹0';
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  if (abs >= 10000000) {
    return `${sign}₹${(abs / 10000000).toFixed(2).replace(/\.?0+$/, '')}Cr`;
  }
  if (abs >= 100000) {
    return `${sign}₹${(abs / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  }
  if (abs >= 1000) {
    return `${sign}₹${(abs / 1000).toFixed(0)}K`;
  }
  return `${sign}₹${abs}`;
}

export function formatCurrency(value, currency = 'INR', usdRate = DEFAULT_USD_RATE) {
  return formatCurrencyValue(value, currency, usdRate);
}

export function formatDate(value, formatter = dateFormatter) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : formatter.format(date);
}

export function toDateInputValue(value) {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

/**
 * Formats an INR value using Indian Cr / L / K suffixes for chart axes.
 */
export function formatCompactInr(value) {
  return formatCompactCurrencyValue(value, 'INR', DEFAULT_USD_RATE);
}

const ENUM_LABELS = {
  PURCHASE: 'Purchase',
  REDEMPTION: 'Redemption',
  SIP: 'SIP',
  WEEKLY: 'Weekly',
  MONTHLY: 'Monthly',
  QUARTERLY: 'Quarterly',
  ACTIVE: 'Active',
  PAUSED: 'Paused',
  COMPLETED: 'Completed',
  EQUITY: 'Equity',
  DEBT: 'Debt',
};

export function formatEnumLabel(value) {
  if (!value) return '—';
  const key = String(value).toUpperCase();
  if (ENUM_LABELS[key]) return ENUM_LABELS[key];
  return key.charAt(0) + key.slice(1).toLowerCase();
}

export function pluralize(count, singular, plural = `${singular}s`) {
  const safeCount = Number(count) || 0;
  return `${safeCount} ${safeCount === 1 ? singular : plural}`;
}
