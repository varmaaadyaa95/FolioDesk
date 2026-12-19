import { useLanguage, usePageTitle } from '../i18n/useLanguage';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, RefreshCw } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import {
  AssetAllocationChart,
  InvestmentDistributionChart,
  PortfolioTrendChart,
} from '../components/DashboardCharts';
import { DashboardSkeleton, ErrorState } from '../components/StateFeedback';
import { usePreferences } from '../context/usePreferences';
import { fetchDashboardOverview } from '../services/dashboardService';

function getDueText(daysUntilDue, t) {
  if (daysUntilDue === 0) return { label: t('Due today'), urgent: true };
  if (daysUntilDue === 1) return { label: t('Tomorrow'), urgent: true };
  return { label: t('In {days}d', { days: daysUntilDue }), urgent: false };
}

export default function DashboardPage() {
  const { t, pluralize, formatEnumLabel, formatDate } = useLanguage();
  const { formatCurrency } = usePreferences();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  usePageTitle(t('Dashboard'));

  const loadDashboard = useCallback(async ({ isRefresh = false } = {}) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError('');
    try {
      const data = await fetchDashboardOverview();
      setOverview(data);
    } catch (err) {
      setError(err?.message || 'Unable to fetch dashboard data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchDashboardOverview()
      .then((data) => {
        if (active) {
          setOverview(data);
          setError('');
        }
      })
      .catch((err) => {
        if (active) {
          setError(err?.message || 'Unable to fetch dashboard data.');
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const summary = overview?.summary || {
    totalClients: 0,
    totalInvestedAmount: 0,
    currentPortfolioValue: 0,
    overallGainLoss: 0,
    overallGainLossPercent: 0,
  };

  const gainValue = Number(summary.overallGainLoss ?? 0);
  const gainPercent = Number(summary.overallGainLossPercent ?? 0);
  const gainState = gainValue > 0 ? 'positive' : gainValue < 0 ? 'negative' : 'neutral';

  const latestTrendDate =
    overview?.portfolioTrend?.length > 0
      ? overview.portfolioTrend[overview.portfolioTrend.length - 1].date
      : null;

  const upcomingSips = overview?.upcomingSips || [];
  const dueTodayCount = upcomingSips.filter((sip) => sip.daysUntilDue === 0).length;
  const isEmptyPractice = !loading && !error && summary.totalClients === 0;

  return (
    <AppLayout>
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-100">
              {t('Portfolio overview')}
            </h1>
            {latestTrendDate && (
              <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {t('Latest snapshot ·')} {formatDate(latestTrendDate)}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => loadDashboard({ isRefresh: true })}
            disabled={loading || refreshing}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] font-medium hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
            {refreshing ? t('Refreshing…') : t('Refresh')}
          </button>
        </div>

        {loading ? (
          <DashboardSkeleton />
        ) : error ? (
          <ErrorState
            title={t('Unable to load dashboard data')}
            message={error}
            onRetry={() => loadDashboard()}
          />
        ) : (
          <>
            <section aria-label={t('Firm summary metrics')} className="practice-summary">
              <div>
                <h2>{t('Current value')}</h2>
                <p>{formatCurrency(summary.currentPortfolioValue)}</p>
                <span>{t('Latest NAV')}</span>
              </div>
              <div>
                <h2>{t('Net invested')}</h2>
                <p>{formatCurrency(summary.totalInvestedAmount)}</p>
                <span>{t('Average cost basis')}</span>
              </div>
              <div className={gainState === 'positive' ? 'text-emerald-700 dark:text-emerald-400'
                : gainState === 'negative' ? 'text-red-700 dark:text-rose-400' : ''}>
                <h2>{t('Unrealized gain / loss')}</h2>
                <p>{gainState === 'positive' ? '+' : ''}{formatCurrency(gainValue)}</p>
                <span>{gainState === 'positive' ? '+' : ''}{gainPercent.toFixed(2)}{t('% overall')}</span>
              </div>
              <div>
                <h2>{t('Clients')}</h2>
                <p>{summary.totalClients}</p>
                <Link to="/clients" className="inline-flex items-center gap-1 text-accent hover:underline">
                  {t('Directory')} <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </section>

            {isEmptyPractice ? (
              <section
                aria-label={t('Workspace setup guide')}
                className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {t('Get started with Lotbind')}
                </h2>
                <ol className="mt-4 grid grid-cols-1 divide-y divide-slate-200 md:grid-cols-3 md:divide-x md:divide-y-0 dark:divide-slate-800">
                  <li className="py-4 first:pt-0 last:pb-0 md:px-6 md:py-0 md:first:pl-0 md:last:pr-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      <span className="tabular-nums">1.</span> {t('Add a client')}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {t('Create a client profile to begin tracking holdings.')}
                    </p>
                    <Link
                      to="/clients"
                      className="mt-3 inline-flex min-h-11 items-center text-xs font-semibold text-accent hover:underline md:min-h-7"
                    >
                      {t('Clients')}
                    </Link>
                  </li>
                  <li className="py-4 first:pt-0 last:pb-0 md:px-6 md:py-0 md:first:pl-0 md:last:pr-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      <span className="tabular-nums">2.</span> {t('Record holdings')}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {t('Log Equity or Debt investments and purchase entries.')}
                    </p>
                    <Link
                      to="/investments"
                      className="mt-3 inline-flex min-h-11 items-center text-xs font-semibold text-accent hover:underline md:min-h-7"
                    >
                      {t('Investments')}
                    </Link>
                  </li>
                  <li className="py-4 first:pt-0 last:pb-0 md:px-6 md:py-0 md:first:pl-0 md:last:pr-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      <span className="tabular-nums">3.</span> {t('Schedule SIPs')}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {t('Configure recurring installments for due-date tracking.')}
                    </p>
                    <Link
                      to="/sip-management"
                      className="mt-3 inline-flex min-h-11 items-center text-xs font-semibold text-accent hover:underline md:min-h-7"
                    >
                      {t('SIP management')}
                    </Link>
                  </li>
                </ol>
              </section>
            ) : (
              <>
                <div className="dashboard-grid">
                  <PortfolioTrendChart data={overview?.portfolioTrend || []} />
                  <AssetAllocationChart data={overview?.assetAllocation || []} />
                  <InvestmentDistributionChart data={overview?.investmentDistribution || []} />
                  <div className="flex min-w-0 flex-col gap-5">
                    <section
                      aria-label={t('Upcoming SIP Schedule')}
                      className="flex flex-1 flex-col rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="mb-3 flex items-baseline justify-between gap-3">
                        <div className="flex flex-wrap items-baseline gap-2.5">
                          <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
                            {t('Upcoming SIPs')}
                          </h2>
                          {dueTodayCount > 0 && (
                            <span className="text-xs font-semibold tabular-nums text-[#B45309] dark:text-amber-400">
                              {dueTodayCount} {t('due today')}
                            </span>
                          )}
                        </div>
                        <Link
                          to="/sip-management"
                          className="inline-flex min-h-11 items-center text-xs font-medium text-accent hover:underline md:min-h-7"
                        >
                          {t('Manage SIPs')}
                        </Link>
                      </div>

                      {upcomingSips.length === 0 ? (
                        <div className="flex flex-1 flex-col items-center justify-center gap-2 border-t border-slate-100 py-8 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
                          <p>{t('No active SIP plans scheduled.')}</p>
                          <Link
                            to="/sip-management"
                            className="text-xs font-medium text-accent hover:underline"
                          >
                            {t('Create a SIP plan')}
                          </Link>
                        </div>
                      ) : (
                        <ul className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                          {upcomingSips.map((sip) => {
                            const due = getDueText(sip.daysUntilDue, t);
                            return (
                              <li
                                key={sip.id}
                                className="flex items-center justify-between gap-3 py-3 last:pb-0"
                              >
                                <div className="min-w-0">
                                  <Link
                                    to={`/sip-management/${sip.id}`}
                                    className="block truncate text-sm font-medium text-slate-900 hover:text-accent dark:text-slate-100"
                                  >
                                    {sip.investmentName}
                                  </Link>
                                  <p className="mt-0.5 truncate text-xs tabular-nums text-slate-500 dark:text-slate-400">
                                    <Link
                                      to={`/clients/${sip.clientId}`}
                                      className="hover:text-slate-900 hover:underline dark:hover:text-slate-200"
                                    >
                                      {sip.clientName}
                                    </Link>{' '}
                                    · {formatDate(sip.nextDueDate)} · {formatEnumLabel(sip.frequency)}
                                  </p>
                                </div>

                                <div className="shrink-0 text-right">
                                  <p className="text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                    {formatCurrency(sip.installmentAmount)}
                                  </p>
                                  <p
                                    className={`mt-0.5 text-xs tabular-nums ${
                                      due.urgent
                                        ? 'font-semibold text-[#B45309] dark:text-amber-400'
                                        : 'font-medium text-slate-500 dark:text-slate-400'
                                    }`}
                                  >
                                    {due.label}
                                  </p>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </section>
                    <section aria-label={t('Advisor revenue')} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h2 className="text-[15px] font-semibold">{t('Estimated trail commission')}</h2>
                        <Link to="/investments" className="text-xs font-medium text-accent hover:underline">{t('Review plans')}</Link>
                      </div>
                      <div className="mt-3 flex flex-wrap items-baseline gap-x-6 gap-y-1 text-lg font-semibold tracking-tight">
                        <p>{formatCurrency(summary.estimatedAnnualTrailRevenue ?? 0)} <span className="text-xs font-normal text-slate-500 dark:text-slate-400">{t('/ year')}</span></p>
                        <p>{formatCurrency(summary.estimatedMonthlyTrailRevenue ?? 0)} <span className="text-xs font-normal text-slate-500 dark:text-slate-400">{t('/ month')}</span></p>
                      </div>
                      <p className="mt-2 text-sm text-balance text-slate-600 dark:text-slate-400">{t('Regular plans only. Excluded from client returns and XIRR.')}</p>
                    </section>
                  </div>
                </div>

                {/* Band 3: Recent Transactions & Recent Clients */}
                <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
                  <section
                    aria-label={t('Recent Transactions')}
                    className="flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white xl:col-span-8 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-baseline justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                      <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
                        {t('Recent transactions')}
                      </h2>
                      <Link
                        to="/investments"
                        className="inline-flex min-h-11 items-center text-xs font-medium text-accent hover:underline md:min-h-7"
                      >
                        {t('View all')}
                      </Link>
                    </div>

                    {!overview?.recentTransactions?.length ? (
                      <div className="flex flex-1 flex-col items-center justify-center gap-2 py-10 text-sm text-slate-500 dark:text-slate-400">
                        <p>{t('No transactions recorded yet.')}</p>
                        <Link
                          to="/investments"
                          className="text-xs font-medium text-accent hover:underline"
                        >
                          {t('Record a transaction')}
                        </Link>
                      </div>
                    ) : (
                      <>
                        {/* Mobile stacked transaction list */}
                        <ul className="divide-y divide-slate-100 px-5 py-2 md:hidden dark:divide-slate-800">
                          {overview.recentTransactions.map((tx) => {
                            const isRedemption = tx.transactionType === 'REDEMPTION';
                            return (
                              <li key={tx.id} className="space-y-1 py-3">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <Link
                                      to={`/investments/${tx.investmentId}`}
                                      className="block truncate text-sm font-medium text-slate-900 hover:text-accent dark:text-slate-100"
                                    >
                                      {tx.investmentName}
                                    </Link>
                                    <Link
                                      to={`/clients/${tx.clientId}`}
                                      className="block truncate text-xs text-slate-500 hover:underline dark:text-slate-400"
                                    >
                                      {tx.clientName}
                                    </Link>
                                  </div>
                                  <p
                                    className={`shrink-0 text-sm font-semibold tabular-nums ${
                                      isRedemption
                                        ? 'text-red-700 dark:text-rose-400'
                                        : 'text-slate-900 dark:text-slate-100'
                                    }`}
                                  >
                                    {isRedemption ? '-' : '+'}
                                    {formatCurrency(tx.amount)}
                                  </p>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                                  <span
                                    className={`font-medium ${
                                      isRedemption
                                        ? 'text-red-700 dark:text-rose-400'
                                        : tx.transactionType === 'SIP'
                                          ? 'text-accent'
                                          : 'text-slate-600 dark:text-slate-400'
                                    }`}
                                  >
                                    {formatEnumLabel(tx.transactionType)}
                                  </span>
                                  <span className="tabular-nums">
                                    {isRedemption ? '-' : '+'}
                                    {Number(tx.units).toFixed(3)} {t('units @')}{' '}
                                    {formatCurrency(tx.pricePerUnit)} ·{' '}
                                    {formatDate(tx.transactionDate)}
                                  </span>
                                </div>
                              </li>
                            );
                          })}
                        </ul>

                        {/* Desktop table */}
                        <div className="hidden overflow-x-auto md:block">
                          <table className="w-full border-collapse text-left text-sm">
                            <thead>
                              <tr className="border-b border-slate-200 bg-canvas text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                                <th className="px-5 py-2.5">{t('Client')}</th>
                                <th className="px-3 py-2.5">{t('Investment')}</th>
                                <th className="px-3 py-2.5">{t('Type')}</th>
                                <th className="px-3 py-2.5">{t('Date')}</th>
                                <th className="px-5 py-2.5 text-right">{t('Amount')}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                              {overview.recentTransactions.map((tx) => {
                                const isRedemption = tx.transactionType === 'REDEMPTION';
                                return (
                                  <tr
                                    key={tx.id}
                                    className="hover:bg-canvas dark:hover:bg-slate-800/50"
                                  >
                                    <td className="max-w-40 px-5 py-3">
                                      <Link
                                        to={`/clients/${tx.clientId}`}
                                        className="block truncate font-medium text-slate-900 hover:text-accent dark:text-slate-100"
                                      >
                                        {tx.clientName}
                                      </Link>
                                    </td>
                                    <td className="px-3 py-3">
                                      <Link
                                        to={`/investments/${tx.investmentId}`}
                                        className="font-medium text-slate-900 hover:text-accent dark:text-slate-100"
                                      >
                                        {tx.investmentName}
                                      </Link>
                                      <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                                        {isRedemption ? '-' : '+'}
                                        {Number(tx.units).toFixed(3)} {t('units @')}{' '}
                                        {formatCurrency(tx.pricePerUnit)}
                                      </p>
                                    </td>
                                    <td className="px-3 py-3 whitespace-nowrap">
                                      <span
                                        className={`text-xs font-semibold ${
                                          isRedemption
                                            ? 'text-red-700 dark:text-rose-400'
                                            : tx.transactionType === 'SIP'
                                              ? 'text-accent'
                                              : 'text-slate-600 dark:text-slate-400'
                                        }`}
                                      >
                                        {formatEnumLabel(tx.transactionType)}
                                      </span>
                                    </td>
                                    <td className="px-3 py-3 whitespace-nowrap text-xs tabular-nums text-slate-500 dark:text-slate-400">
                                      {formatDate(tx.transactionDate)}
                                    </td>
                                    <td
                                      className={`px-5 py-3 whitespace-nowrap text-right font-semibold tabular-nums ${
                                        isRedemption
                                          ? 'text-red-700 dark:text-rose-400'
                                          : 'text-slate-900 dark:text-slate-100'
                                      }`}
                                    >
                                      {isRedemption ? '-' : '+'}
                                      {formatCurrency(tx.amount)}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </section>

                  <section
                    aria-label={t('Recently Added Clients')}
                    className="flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white xl:col-span-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-baseline justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                      <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
                        {t('Recent clients')}
                      </h2>
                      <Link
                        to="/clients"
                        className="inline-flex min-h-11 items-center text-xs font-medium text-accent hover:underline md:min-h-7"
                      >
                        {t('View all')}
                      </Link>
                    </div>

                    {!overview?.recentClients?.length ? (
                      <div className="flex flex-1 flex-col items-center justify-center gap-2 px-5 py-10 text-sm text-slate-500 dark:text-slate-400">
                        <p>{t('No clients onboarded yet.')}</p>
                        <Link
                          to="/clients"
                          className="text-xs font-medium text-accent hover:underline"
                        >
                          {t('Add a client')}
                        </Link>
                      </div>
                    ) : (
                      <ul className="divide-y divide-slate-100 p-5 dark:divide-slate-800">
                        {overview.recentClients.map((client) => (
                          <li
                            key={client.id}
                            className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                          >
                            <div className="min-w-0">
                              <Link
                                to={`/clients/${client.id}`}
                                className="block truncate text-sm font-medium text-slate-900 hover:text-accent dark:text-slate-100"
                              >
                                {client.name}
                              </Link>
                              <p className="mt-0.5 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                                {t('Added')} {formatDate(client.createdAt)}
                              </p>
                            </div>

                            <div className="shrink-0 text-right text-xs tabular-nums">
                              <p className="font-medium text-slate-900 dark:text-slate-100">
                                {pluralize(client.investmentCount, 'holding')}
                              </p>
                              <p className="mt-0.5 font-medium text-accent">
                                {pluralize(client.activeSipCount, 'active SIP')}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}
