import { useEffect, useState } from 'react';
import AppLayout from '../components/AppLayout';
import { useAuth } from '../context/useAuth';
import { usePreferences } from '../context/usePreferences';
import { formatDate } from '../utils/formatters';

const THEME_OPTIONS = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

const CURRENCY_OPTIONS = [
  { value: 'INR', label: 'INR ₹' },
  { value: 'USD', label: 'USD $' },
];

export default function SettingsPage() {
  const { advisor } = useAuth();
  const { theme, setTheme, currency, setCurrency, usdRate, setUsdRate } = usePreferences();
  const [rateInput, setRateInput] = useState(() => Number(usdRate || 84.5).toFixed(2));
  const [rateError, setRateError] = useState('');

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Settings — FolioDesk';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  function handleRateChange(event) {
    const nextValue = event.target.value;
    setRateInput(nextValue);

    const parsed = Number(nextValue);
    if (nextValue.trim() !== '' && Number.isFinite(parsed) && parsed > 0) {
      setUsdRate(parsed);
      setRateError('');
    } else {
      setRateError('Enter a rate greater than 0');
    }
  }

  function handleRateBlur() {
    const parsed = Number(rateInput);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setRateInput(Number(usdRate || 84.5).toFixed(2));
      setRateError('');
      return;
    }
    setRateInput(parsed.toFixed(2));
    setRateError('');
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-100">
          Settings
        </h1>

        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Advisor Profile
            </h2>
          </div>

          <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0 dark:divide-slate-800">
            <div className="px-6 py-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Full Name</p>
              <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {advisor?.name || '—'}
              </p>
            </div>

            <div className="px-6 py-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Work Email</p>
              <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {advisor?.email || '—'}
              </p>
            </div>

            <div className="px-6 py-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Member Since</p>
              <p className="mt-1.5 text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {formatDate(advisor?.createdAt)}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Workspace Preferences
            </h2>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            <div className="flex flex-col gap-3 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Appearance
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Select Light, Dark, or follow your OS appearance setting.
                </p>
              </div>

              <div
                role="radiogroup"
                aria-label="Appearance theme"
                className="inline-flex w-fit rounded-lg border border-slate-200 bg-[#F8FAFC] p-1 dark:border-slate-800 dark:bg-slate-950"
              >
                {THEME_OPTIONS.map((option) => {
                  const selected = theme === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setTheme(option.value)}
                      className={`min-h-8 rounded-md px-3.5 py-1 text-xs transition ${
                        selected
                          ? 'bg-white font-semibold text-[#1D4ED8] shadow-xs dark:bg-slate-800 dark:text-blue-400'
                          : 'font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-3 px-6 py-5 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Reporting Currency
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Underlying holdings &amp; XIRR remain calculated in INR
                </p>
              </div>

              <div className="flex flex-col items-start gap-2.5 sm:items-end">
                <div className="flex flex-wrap items-center gap-3">
                  <div
                    role="radiogroup"
                    aria-label="Reporting currency"
                    className="inline-flex rounded-lg border border-slate-200 bg-[#F8FAFC] p-1 dark:border-slate-800 dark:bg-slate-950"
                  >
                    {CURRENCY_OPTIONS.map((option) => {
                      const selected = currency === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setCurrency(option.value)}
                          className={`min-h-8 rounded-md px-3.5 py-1 text-xs transition ${
                            selected
                              ? 'bg-white font-semibold text-[#1D4ED8] shadow-xs dark:bg-slate-800 dark:text-blue-400'
                              : 'font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                          }`}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>

                  {currency === 'USD' && (
                    <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                      <label htmlFor="usd-exchange-rate" className="font-medium whitespace-nowrap">
                        1 USD =
                      </label>
                      <input
                        id="usd-exchange-rate"
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={rateInput}
                        onChange={handleRateChange}
                        onBlur={handleRateBlur}
                        aria-label="USD to INR exchange rate"
                        className="w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-right text-sm font-medium tabular-nums text-slate-900 outline-none focus:border-[#1D4ED8] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      <span className="font-medium">INR</span>
                    </div>
                  )}
                </div>

                {currency === 'USD' && rateError && (
                  <p role="alert" className="text-xs text-[#B91C1C] dark:text-rose-400">
                    {rateError}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </AppLayout>
  );
}
