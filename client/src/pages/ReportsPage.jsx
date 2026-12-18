import { useLanguage, usePageTitle } from '../i18n/useLanguage';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { LoadingState } from '../components/StateFeedback';
import { usePreferences } from '../context/usePreferences';
import { fetchClients } from '../services/clientService';
import {
  downloadClientPdfReport,
  fetchClientPerformancePreview,
} from '../services/reportService';

const PERIOD_OPTIONS = [
  { value: 'ALL', label: 'All Time' },
  { value: '1M', label: 'Last 1 Month' },
  { value: '3M', label: 'Last 3 Months' },
  { value: '6M', label: 'Last 6 Months' },
  { value: '1Y', label: 'Last 1 Year' },
  { value: 'CUSTOM', label: 'Custom Date Range' },
];

const TODAY_DATE = new Date().toISOString().slice(0, 10);

export default function ReportsPage() {
  const { t, formatDate } = useLanguage();
  const { formatCurrency } = usePreferences();
  const [searchParams] = useSearchParams();
  const initialClientId = searchParams.get('clientId') || '';

  const [clients, setClients] = useState([]);
  const [selectedClientId, setSelectedClientId] = useState(initialClientId);
  const [range, setRange] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState(TODAY_DATE);

  const [preview, setPreview] = useState(null);
  const [loadingClients, setLoadingClients] = useState(true);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const [downloadedFile, setDownloadedFile] = useState('');

  usePageTitle(t('Reports'));

  useEffect(() => {
    let active = true;
    async function loadClients() {
      try {
        const list = await fetchClients();
        if (active) {
          setClients(list);
          if (!initialClientId && list.length > 0) {
            setSelectedClientId(String(list[0].id));
          }
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoadingClients(false);
      }
    }
    loadClients();
    return () => {
      active = false;
    };
  }, [initialClientId]);

  useEffect(() => {
    if (!selectedClientId) {
      return undefined;
    }

    let active = true;
    async function loadPreview() {
      try {
        const data = await fetchClientPerformancePreview(selectedClientId);
        if (active) {
          setPreview(data);
          setError('');
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoadingPreview(false);
      }
    }
    loadPreview();
    return () => {
      active = false;
    };
  }, [selectedClientId]);

  const displayedPreview = selectedClientId ? preview : null;
  const showCagr = Boolean(
    displayedPreview?.cagr?.applicable &&
      typeof displayedPreview.cagr.percentage === 'number' &&
      Number.isFinite(displayedPreview.cagr.percentage)
  );

  async function handleGenerateAndDownload(event) {
    event.preventDefault();
    setDownloadedFile('');
    setError('');

    if (!selectedClientId) {
      setError('Please select a client to generate a report.');
      return;
    }

    if (range === 'CUSTOM') {
      if (!startDate || !endDate) {
        setError('Please provide both start date and end date for the custom reporting period.');
        return;
      }
      if (endDate < startDate) {
        setError('End date must be on or after start date.');
        return;
      }
    }

    setDownloading(true);
    try {
      const { blob, filename } = await downloadClientPdfReport(selectedClientId, {
        range,
        startDate,
        endDate,
      });

      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(blobUrl);

      setDownloadedFile(filename);
    } catch (err) {
      setError(err.message);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-100">
          {t('Client portfolio reports')}
        </h1>

        {/* Report Generator Controls */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-5 border-b border-slate-200 pb-4 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t('Configure PDF Report')}
            </h2>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
            >
              {t(error)}
            </div>
          )}

          {downloadedFile && (
            <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              {t('Downloaded {filename}', { filename: downloadedFile })}
            </div>
          )}

          <form onSubmit={handleGenerateAndDownload} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="report-client"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  {t('Client')}
                </label>
                <select
                  id="report-client"
                  value={selectedClientId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedClientId(nextId);
                    setLoadingPreview(Boolean(nextId));
                    setDownloadedFile('');
                  }}
                  disabled={loadingClients}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-accent dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="">
                    {loadingClients ? t('Loading clients...') : t('Select a client...')}
                  </option>
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.name} ({client.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="report-period"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  {t('Reporting Period')}
                </label>
                <select
                  id="report-period"
                  value={range}
                  onChange={(e) => {
                    setRange(e.target.value);
                    setDownloadedFile('');
                  }}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-accent dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {PERIOD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {t(opt.label)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {range === 'CUSTOM' && (
              <div className="grid grid-cols-1 gap-4 rounded-lg bg-canvas p-4 sm:grid-cols-2 dark:bg-slate-950">
                <div>
                  <label
                    htmlFor="report-start"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    {t('Period Start Date')}
                  </label>
                  <input
                    id="report-start"
                    type="date"
                    max={TODAY_DATE}
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-accent dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="report-end"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    {t('Period End Date')}
                  </label>
                  <input
                    id="report-end"
                    type="date"
                    max={TODAY_DATE}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-accent dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t('Includes valuation summary, XIRR/CAGR, Equity vs Debt split, holdings, transactions, and disclosures.')}
              </p>

              <button
                type="submit"
                disabled={downloading || !selectedClientId}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-action px-5 py-2 text-sm font-semibold text-on-action transition hover:bg-action/85 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                {downloading ? t('Generating PDF...') : t('Generate & Download PDF')}
              </button>
            </div>
          </form>
        </section>

        {/* Live Report Preview */}
        {loadingPreview ? (
          <LoadingState message={t('Loading client report preview...')} />
        ) : (
          displayedPreview && (
            <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {t('Statement Preview:')} {displayedPreview.client.name}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {displayedPreview.client.email}
                  </p>
                </div>
                <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {t('Valuation Date:')} {formatDate(displayedPreview.valuationDate)}
                </span>
              </div>

              {!displayedPreview.valuationComplete && (
                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                  {t('Missing latest price data for:')}{' '}
                  {displayedPreview.missingPriceHoldings.map((m) => m.investmentName).join(', ')}.{' '}
                  {t('The PDF will explicitly note this data limitation.')}
                </div>
              )}

              {/* Borderless tinted metric strip */}
              <div
                className={`mt-5 metric-grid grid grid-cols-1 divide-y divide-slate-200 rounded-lg bg-canvas sm:grid-cols-2 sm:divide-y-0 xl:divide-x dark:divide-slate-800 dark:bg-slate-950 ${
                  showCagr ? 'xl:grid-cols-5' : 'xl:grid-cols-4'
                }`}
              >
                <div className="p-4 sm:border-b sm:border-r sm:border-slate-200 xl:border-b-0 dark:sm:border-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t('Net Invested')}</p>
                  <p className="mt-1 text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(displayedPreview.netInvestedAmount)}
                  </p>
                </div>
                <div className="p-4 sm:border-b sm:border-slate-200 xl:border-b-0 dark:sm:border-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t('Current Value')}</p>
                  <p className="mt-1 text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {displayedPreview.currentPortfolioValue !== null
                      ? formatCurrency(displayedPreview.currentPortfolioValue)
                      : t('Unavailable')}
                  </p>
                </div>
                <div
                  className={`p-4 sm:border-r sm:border-slate-200 dark:sm:border-slate-800 ${
                    showCagr ? 'sm:border-b xl:border-b-0' : ''
                  }`}
                >
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t('Absolute Return')}</p>
                  <p className={`mt-1 text-base font-bold tabular-nums ${
                    !displayedPreview.absoluteReturn.calculable || displayedPreview.absoluteReturn.percentage === 0
                      ? 'text-slate-900 dark:text-slate-100'
                      : displayedPreview.absoluteReturn.percentage > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-700 dark:text-rose-400'
                  }`}>
                    {displayedPreview.absoluteReturn.calculable
                      ? `${displayedPreview.absoluteReturn.percentage.toFixed(2)}%`
                      : t('N/A')}
                  </p>
                </div>
                <div
                  className={`p-4 ${
                    showCagr
                      ? 'sm:border-b sm:border-slate-200 xl:border-b-0 dark:sm:border-slate-800'
                      : ''
                  }`}
                >
                  <p className="text-xs text-slate-500 dark:text-slate-400">XIRR</p>
                  <p className="mt-1 text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {displayedPreview.xirr.calculable ? `${displayedPreview.xirr.percentage.toFixed(2)}%` : t('N/A')}
                  </p>
                </div>
                {showCagr && (
                  <div className="p-4">
                    <p className="text-xs text-slate-500 dark:text-slate-400">CAGR</p>
                    <p className="mt-1 text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      {displayedPreview.cagr.percentage.toFixed(2)}%
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-5 grid grid-cols-1 gap-6 border-t border-slate-200 pt-5 sm:grid-cols-2 dark:border-slate-800">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
                    {t('Equity vs Debt Split')}
                  </p>
                  {displayedPreview.allocation.valuationComplete ? (
                    <div className="mt-2.5 space-y-2 text-sm">
                      {displayedPreview.allocation.byCategory.map((c) => (
                        <div key={c.category} className="flex justify-between">
                          <span className="text-slate-600 dark:text-slate-400">{t(c.label)}</span>
                          <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                            {formatCurrency(c.value)} ({c.percentage.toFixed(2)}%)
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                      {t('Unavailable (missing price data)')}
                    </p>
                  )}
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
                    {t('Holdings Included (')}{displayedPreview.holdings.length})
                  </p>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                    {displayedPreview.holdings.length === 0 ? (
                      <li>{t('No investments recorded yet.')}</li>
                    ) : (
                      displayedPreview.holdings.map((h) => (
                        <li key={h.id} className="flex justify-between gap-2">
                          <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                            {h.investmentName}
                          </span>
                          <span className="shrink-0 font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                            {h.currentValue !== null ? formatCurrency(h.currentValue) : t('N/A')}
                          </span>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              </div>
            </section>
          )
        )}
      </div>
    </AppLayout>
  );
}
