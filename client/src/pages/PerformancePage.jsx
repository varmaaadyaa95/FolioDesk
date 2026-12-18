import { useLanguage, usePageTitle } from '../i18n/useLanguage';
import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import AppLayout from '../components/AppLayout';
import { ErrorState, LoadingState } from '../components/StateFeedback';
import {
  ContributionsOverTimeChart,
  MonthlyInvestmentHistoryChart,
  PortfolioValueHistoryChart,
  ValueVsInvestedChart,
} from '../components/PerformanceCharts';
import { usePreferences } from '../context/usePreferences';
import { fetchClients } from '../services/clientService';
import { fetchPerformanceAnalytics } from '../services/performanceService';

const TIME_RANGES = [
  { value: '1M', label: '1M' },
  { value: '3M', label: '3M' },
  { value: '6M', label: '6M' },
  { value: '1Y', label: '1Y' },
  { value: 'ALL', label: 'All Time' },
];

function CategoryTooltip({ active, payload, label, formatCurrency }) {
  const { t } = useLanguage();
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{t(label)}</p>
      {payload.map((entry) => (
        <p key={entry.name} className="text-xs tabular-nums text-slate-700 dark:text-slate-300">
          {entry.name}:{' '}
          <strong className="text-slate-900 dark:text-slate-100">
            {entry.value !== null && entry.value !== undefined
              ? formatCurrency(entry.value)
              : t('N/A')}
          </strong>
        </p>
      ))}
    </div>
  );
}

export default function PerformancePage() {
  const { t, formatMonth } = useLanguage();
  const { formatCurrency, formatCompactCurrency } = usePreferences();

  const [clients, setClients] = useState([]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [range, setRange] = useState('ALL');
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  usePageTitle(t('Performance Analytics'));

  useEffect(() => {
    let active = true;
    async function loadClients() {
      try {
        const list = await fetchClients();
        if (active) setClients(list);
      } catch (err) {
        if (active) setError(err.message);
      }
    }
    loadClients();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadAnalytics() {
      setLoading(true);
      try {
        const data = await fetchPerformanceAnalytics({
          clientId: selectedClientId,
          range,
        });
        if (active) {
          setAnalytics(data);
          setError('');
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadAnalytics();
    return () => {
      active = false;
    };
  }, [selectedClientId, range]);

  const summary = analytics?.summary;
  const gainLoss = summary?.unrealizedGainLoss;
  const isGainPositive = (gainLoss ?? 0) > 0;
  const isGainNegative = (gainLoss ?? 0) < 0;
  const equityVsDebt = analytics?.equityVsDebtPerformance || [];
  const monthlyHistory = analytics?.monthlyInvestmentHistory || [];
  const notes = analytics?.dataQualityNotes || [];
  const showCagr = Boolean(
    summary?.cagr?.applicable &&
      typeof summary.cagr.percentage === 'number' &&
      Number.isFinite(summary.cagr.percentage)
  );

  const gridStroke = 'var(--grid)';
  const axisStroke = 'var(--grid)';
  const tickFill = 'var(--axis)';

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header & Filters */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-100">
            {t('Performance analytics')}
          </h1>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              aria-label={t('Filter performance by client')}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-800 outline-none focus:border-accent dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="">{t('All Clients')}</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <div
              role="group"
              aria-label={t('Timeframe filter')}
              className="inline-flex rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900"
            >
              {TIME_RANGES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setRange(item.value)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                    range === item.value
                      ? 'bg-accent-soft text-accent'
                      : 'text-slate-600 hover:bg-canvas hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                  }`}
                >
                  {t(item.label)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <LoadingState message={t('Computing portfolio analytics...')} />
        ) : error ? (
          <ErrorState title={t('Unable to load performance analytics')} message={error} />
        ) : (
          <>
            {/* Data Coverage Notes */}
            {notes.length > 0 && (
              <div className="border-l-2 border-accent pl-3 text-sm text-slate-600 dark:text-slate-400">
                <div className="space-y-1">
                  {notes.map((note) => (
                    <p key={note}>
                      {note.startsWith('Portfolio value trend plots ') && note.includes('without interpolating missing dates') && analytics?.portfolioValueOverTime?.length > 1
                        ? t('Based on {count} recorded valuations. Missing dates are omitted.', { count: analytics.portfolioValueOverTime.length })
                        : note}
                    </p>
                  ))}
                </div>
              </div>
            )}

            {/* Unified KPI Strip */}
            <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div
                className={`metric-grid grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 sm:divide-y-0 xl:divide-x dark:divide-slate-800 ${
                  showCagr ? 'xl:grid-cols-5' : 'xl:grid-cols-4'
                }`}
              >
                <div className="p-5 sm:border-b sm:border-r sm:border-slate-200 xl:border-b-0 dark:sm:border-slate-800">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {t('Net Invested')}
                  </p>
                  <p className="mt-1.5 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(summary?.netInvestedAmount)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {t('Active cost basis')}
                  </p>
                </div>

                <div className="p-5 sm:border-b sm:border-slate-200 xl:border-b-0 dark:sm:border-slate-800">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {t('Current Value')}
                  </p>
                  <p className="mt-1.5 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {summary?.currentPortfolioValue !== null
                      ? formatCurrency(summary?.currentPortfolioValue)
                      : t('Unavailable')}
                  </p>
                  <p
                    className={`mt-1 text-xs font-medium tabular-nums ${
                      gainLoss === null
                        ? 'text-slate-500 dark:text-slate-400'
                        : isGainPositive
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : isGainNegative
                            ? 'text-red-700 dark:text-rose-400'
                            : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {gainLoss !== null
                      ? t('{amount} gain/loss', { amount: `${isGainPositive ? '+' : ''}${formatCurrency(gainLoss)}` })
                      : t('Missing asset price')}
                  </p>
                </div>

                <div
                  className={`p-5 sm:border-r sm:border-slate-200 dark:sm:border-slate-800 ${
                    showCagr ? 'sm:border-b xl:border-b-0' : ''
                  }`}
                >
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {t('Absolute Return')}
                  </p>
                  <p
                    className={`mt-1.5 text-xl font-bold tabular-nums ${
                      !summary?.absoluteReturn?.calculable
                        ? 'text-slate-500 dark:text-slate-400'
                        : summary.absoluteReturn.percentage > 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : summary.absoluteReturn.percentage < 0
                            ? 'text-red-700 dark:text-rose-400'
                            : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {summary?.absoluteReturn?.calculable
                      ? `${summary.absoluteReturn.percentage > 0 ? '+' : ''}${summary.absoluteReturn.percentage.toFixed(2)}%`
                      : t('N/A')}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {summary?.absoluteReturn?.error || t('Unrealized return %')}
                  </p>
                </div>

                <div
                  className={`p-5 ${
                    showCagr
                      ? 'sm:border-b sm:border-slate-200 xl:border-b-0 dark:sm:border-slate-800'
                      : ''
                  }`}
                >
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">XIRR</p>
                  <p
                    className={`mt-1.5 text-xl font-bold tabular-nums ${
                      !summary?.xirr?.calculable
                        ? 'text-slate-500 dark:text-slate-400'
                        : summary.xirr.percentage > 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : summary.xirr.percentage < 0
                            ? 'text-red-700 dark:text-rose-400'
                            : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {summary?.xirr?.calculable
                      ? `${summary.xirr.percentage > 0 ? '+' : ''}${summary.xirr.percentage.toFixed(2)}%`
                      : t('N/A')}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {summary?.xirr?.calculable
                      ? t('Annualized cash-flow IRR')
                      : summary?.xirr?.error || t('Not calculable')}
                  </p>
                </div>

                {showCagr && (
                  <div className="p-5">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">CAGR</p>
                    <p
                      className={`mt-1.5 text-xl font-bold tabular-nums ${
                        summary.cagr.percentage > 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : summary.cagr.percentage < 0
                            ? 'text-red-700 dark:text-rose-400'
                            : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {summary.cagr.percentage > 0 ? '+' : ''}
                      {summary.cagr.percentage.toFixed(2)}%
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {t('Over')} {summary.cagr.years} {t('yrs (lump-sum)')}
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* Row 1: Portfolio Value Over Time & Contributions Over Time */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <PortfolioValueHistoryChart data={analytics?.portfolioValueOverTime || []} />
              <ContributionsOverTimeChart data={analytics?.contributionsOverTime || []} />
            </div>

            {/* Row 2: Equity vs Debt Performance & Current Value vs Net Invested */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <section className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-100">
                  {t('Equity vs Debt Performance')}
                </h2>

                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={equityVsDebt}
                      margin={{ top: 8, right: 16, left: 4, bottom: 4 }}
                    >
                      <CartesianGrid stroke={gridStroke} vertical={false} />
                      <XAxis
                        dataKey="label"
                        tickFormatter={t}
                        tick={{ fontSize: 12, fill: tickFill }}
                        axisLine={{ stroke: axisStroke }}
                        tickLine={false}
                      />
                      <YAxis
                        tickFormatter={formatCompactCurrency}
                        tick={{ fontSize: 12, fill: tickFill, style: { fontVariantNumeric: 'tabular-nums' } }}
                        axisLine={false}
                        tickLine={false}
                        width={64}
                      />
                      <Tooltip content={<CategoryTooltip formatCurrency={formatCurrency} />} />
                      <Legend wrapperStyle={{ fontSize: '12px', color: tickFill }} />
                      <Bar
                        dataKey="netInvestedAmount"
                        name={t('Net Invested')}
                        fill="var(--comparison)"
                        radius={[3, 3, 0, 0]}
                      />
                      <Bar
                        dataKey="currentValue"
                        name={t('Current Value')}
                        fill="var(--equity)"
                        radius={[3, 3, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Borderless tinted strip with hairline divider */}
                <div className="mt-4 grid grid-cols-1 divide-y divide-slate-200 rounded-lg bg-canvas sm:grid-cols-2 sm:divide-x sm:divide-y-0 dark:divide-slate-800 dark:bg-slate-950">
                  {equityVsDebt.map((cat) => (
                    <div key={cat.category} className="p-3.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {t(cat.label)}
                        </span>
                        <span className="tabular-nums text-slate-500 dark:text-slate-400">
                          {cat.holdingCount} {t('holdings')}
                        </span>
                      </div>
                      <div className="mt-2 space-y-1 tabular-nums">
                        <div className="flex justify-between">
                          <span className="text-slate-500 dark:text-slate-400">{t('Gain / Loss')}</span>
                          <span
                            className={`font-semibold ${
                              (cat.gainLoss ?? 0) >= 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-red-700 dark:text-rose-400'
                            }`}
                          >
                            {cat.gainLoss !== null ? formatCurrency(cat.gainLoss) : t('N/A')}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500 dark:text-slate-400">{t('Abs Return')}</span>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {cat.absoluteReturnPercent !== null
                              ? `${cat.absoluteReturnPercent.toFixed(2)}%`
                              : t('N/A')}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500 dark:text-slate-400">XIRR</span>
                          <span className="font-semibold text-accent">
                            {cat.xirr?.calculable ? `${cat.xirr.percentage.toFixed(2)}%` : t('N/A')}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <div className="lg:col-span-6">
                <ValueVsInvestedChart data={analytics?.currentValueVsNetInvested || []} />
              </div>
            </div>

            {/* Row 3: Monthly Investment History Chart + Summary Table */}
            <MonthlyInvestmentHistoryChart data={monthlyHistory} />

            {monthlyHistory.length > 0 && (
              <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {t('Monthly Investment Ledger Summary')}
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-canvas text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                        <th className="px-6 py-3">{t('Month')}</th>
                        <th className="px-4 py-3 text-right">{t('Purchases')}</th>
                        <th className="px-4 py-3 text-right">{t('SIPs')}</th>
                        <th className="px-4 py-3 text-right">{t('Redemptions')}</th>
                        <th className="px-6 py-3 text-right">{t('Net Inflow')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {monthlyHistory.map((m) => (
                        <tr
                          key={m.month}
                          className="hover:bg-canvas dark:hover:bg-slate-800/50"
                        >
                          <td className="px-6 py-3 font-medium tabular-nums text-slate-900 dark:text-slate-100">
                            {formatMonth(m)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-slate-700 dark:text-slate-300">
                            {formatCurrency(m.purchases)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-accent">
                            {formatCurrency(m.sips)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-red-700 dark:text-rose-400">
                            {formatCurrency(m.redemptions)}
                          </td>
                          <td
                            className={`px-6 py-3 text-right font-semibold tabular-nums ${
                              m.netInflow >= 0
                                ? 'text-slate-900 dark:text-slate-100'
                                : 'text-red-700 dark:text-rose-400'
                            }`}
                          >
                            {formatCurrency(m.netInflow)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}
