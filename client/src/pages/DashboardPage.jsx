import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Info } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import {
  AssetAllocationChart,
  InvestmentDistributionChart,
  PortfolioTrendChart,
} from '../components/DashboardCharts';
import { DashboardSkeleton, ErrorState } from '../components/StateFeedback';
import { usePreferences } from '../context/usePreferences';
import { fetchDashboardOverview } from '../services/dashboardService';
import { formatDate, formatEnumLabel, pluralize } from '../utils/formatters';

function getDueText(daysUntilDue) {
  if (daysUntilDue === 0) return { label: 'Due today', urgent: true };
  if (daysUntilDue === 1) return { label: 'Tomorrow', urgent: true };
  return { label: `In ${daysUntilDue}d`, urgent: false };
}

export default function DashboardPage() {
  const { formatCurrency } = usePreferences();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Dashboard — FolioDesk';
    return () => {
      document.title = previousTitle;
    };
  }, []);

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
      <div className="space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-100">
              Overview
            </h1>
            {latestTrendDate && (
              <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                Snapshots through {formatDate(latestTrendDate)}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => loadDashboard({ isRefresh: true })}
            disabled={loading || refreshing}
            className="min-h-11 text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] disabled:opacity-50 md:min-h-8 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {loading ? (
          <DashboardSkeleton />
        ) : error ? (
          <ErrorState
            title="Unable to load dashboard data"
            message={error}
            onRetry={() => loadDashboard()}
          />
        ) : (
          <>
            {/* Unified KPI Strip Card */}
            <section
              aria-label="Firm summary metrics"
              className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            >
              <h2 className="sr-only">Firm summary metrics</h2>
              <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x dark:divide-slate-800">
                <div className="p-5 sm:border-b sm:border-r sm:border-slate-200 xl:border-b-0 xl:border-r-0 dark:sm:border-slate-800">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Clients</p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums tracking-[-0.02em] text-slate-900 dark:text-slate-100">
                    {summary.totalClients}
                  </p>
                  <Link
                    to="/clients"
                    className="mt-1 inline-block text-xs font-medium text-[#1D4ED8] hover:underline dark:text-blue-400"
                  >
                    Directory
                  </Link>
                </div>

                <div className="p-5 sm:border-b sm:border-slate-200 xl:border-b-0 dark:sm:border-slate-800">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Net Invested
                  </p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums tracking-[-0.02em] text-slate-900 dark:text-slate-100">
                    {formatCurrency(summary.totalInvestedAmount)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Average cost basis
                  </p>
                </div>

                <div className="p-5 sm:border-r sm:border-slate-200 xl:border-r-0 dark:sm:border-slate-800">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Current Value
                  </p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums tracking-[-0.02em] text-slate-900 dark:text-slate-100">
                    {formatCurrency(summary.currentPortfolioValue)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Marked to latest NAV
                  </p>
                </div>

                <div className="p-5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Unrealized Gain / Loss
                  </p>
                  <p
                    className={`mt-1.5 text-2xl font-bold tabular-nums tracking-[-0.02em] ${
                      gainState === 'positive'
                        ? 'text-[#15803D] dark:text-emerald-400'
                        : gainState === 'negative'
                          ? 'text-[#B91C1C] dark:text-rose-400'
                          : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {gainState === 'positive' ? '+' : ''}
                    {formatCurrency(gainValue)}
                  </p>
                  <p
                    className={`mt-1 text-xs font-medium tabular-nums ${
                      gainState === 'positive'
                        ? 'text-[#15803D] dark:text-emerald-400'
                        : gainState === 'negative'
                          ? 'text-[#B91C1C] dark:text-rose-400'
                          : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {gainState === 'positive' ? '+' : ''}
                    {gainPercent.toFixed(2)}% overall
                  </p>
                </div>
              </div>
            </section>

            {/* Advisor Practice Revenue (Regular Plans — Separate from Client Returns) */}
            <section
              aria-label="Advisor Revenue"
              className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Trail Commission
                  </h2>
                  <span
                    title="Estimated from Regular plan holdings only; excluded from client returns and XIRR."
                    aria-label="Estimated from Regular plan holdings only; excluded from client returns and XIRR."
                    className="inline-flex items-center text-slate-400 transition-colors hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
                  >
                    <Info size={14} aria-hidden="true" />
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Regular plans
                  </span>
                </div>
                <Link
                  to="/investments"
                  className="text-xs font-medium text-[#1D4ED8] hover:underline dark:text-blue-400"
                >
                  Review plan types
                </Link>
              </div>
              <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 sm:divide-x sm:divide-y-0 dark:divide-slate-800">
                <div className="px-5 py-4">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Estimated Annual Trail
                  </p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(summary.estimatedAnnualTrailRevenue ?? 0)}
                    <span className="ml-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                      / yr
                    </span>
                  </p>
                </div>
                <div className="px-5 py-4">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Estimated Monthly Trail
                  </p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(summary.estimatedMonthlyTrailRevenue ?? 0)}
                    <span className="ml-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                      / mo
                    </span>
                  </p>
                </div>
              </div>
            </section>

            {isEmptyPractice ? (
              <section
                aria-label="Workspace setup guide"
                className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Get started with FolioDesk
                </h2>
                <ol className="mt-4 grid grid-cols-1 divide-y divide-slate-200 md:grid-cols-3 md:divide-x md:divide-y-0 dark:divide-slate-800">
                  <li className="py-4 first:pt-0 last:pb-0 md:px-6 md:py-0 md:first:pl-0 md:last:pr-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      <span className="tabular-nums">1.</span> Add a client
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Create a client profile to begin tracking holdings.
                    </p>
                    <Link
                      to="/clients"
                      className="mt-3 inline-flex min-h-11 items-center text-xs font-semibold text-[#1D4ED8] hover:underline md:min-h-7 dark:text-blue-400"
                    >
                      Clients
                    </Link>
                  </li>
                  <li className="py-4 first:pt-0 last:pb-0 md:px-6 md:py-0 md:first:pl-0 md:last:pr-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      <span className="tabular-nums">2.</span> Record holdings
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Log Equity or Debt investments and purchase entries.
                    </p>
                    <Link
                      to="/investments"
                      className="mt-3 inline-flex min-h-11 items-center text-xs font-semibold text-[#1D4ED8] hover:underline md:min-h-7 dark:text-blue-400"
                    >
                      Investments
                    </Link>
                  </li>
                  <li className="py-4 first:pt-0 last:pb-0 md:px-6 md:py-0 md:first:pl-0 md:last:pr-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      <span className="tabular-nums">3.</span> Schedule SIPs
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Configure recurring installments for due-date tracking.
                    </p>
                    <Link
                      to="/sip-management"
                      className="mt-3 inline-flex min-h-11 items-center text-xs font-semibold text-[#1D4ED8] hover:underline md:min-h-7 dark:text-blue-400"
                    >
                      SIP Management
                    </Link>
                  </li>
                </ol>
              </section>
            ) : (
              <>
                {/* Band 1: Portfolio Trend & Upcoming SIP Schedule */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="order-2 lg:order-1 lg:col-span-7">
                    <PortfolioTrendChart data={overview?.portfolioTrend || []} />
                  </div>

                  <section
                    aria-label="Upcoming SIP Schedule"
                    className="order-1 flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 lg:order-2 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="mb-3 flex items-baseline justify-between gap-3">
                      <div className="flex flex-wrap items-baseline gap-2.5">
                        <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
                          Upcoming SIPs
                        </h2>
                        {dueTodayCount > 0 && (
                          <span className="text-xs font-semibold tabular-nums text-[#B45309] dark:text-amber-400">
                            {dueTodayCount} due today
                          </span>
                        )}
                      </div>
                      <Link
                        to="/sip-management"
                        className="inline-flex min-h-11 items-center text-xs font-medium text-[#1D4ED8] hover:underline md:min-h-7 dark:text-blue-400"
                      >
                        Manage SIPs
                      </Link>
                    </div>

                    {upcomingSips.length === 0 ? (
                      <div className="flex flex-1 flex-col items-center justify-center gap-2 border-t border-slate-100 py-8 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        <p>No active SIP plans scheduled.</p>
                        <Link
                          to="/sip-management"
                          className="text-xs font-medium text-[#1D4ED8] hover:underline dark:text-blue-400"
                        >
                          Create a SIP plan
                        </Link>
                      </div>
                    ) : (
                      <ul className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                        {upcomingSips.map((sip) => {
                          const due = getDueText(sip.daysUntilDue);
                          return (
                            <li
                              key={sip.id}
                              className="flex items-center justify-between gap-3 py-3 last:pb-0"
                            >
                              <div className="min-w-0">
                                <Link
                                  to={`/sip-management/${sip.id}`}
                                  className="block truncate text-sm font-medium text-slate-900 hover:text-[#1D4ED8] dark:text-slate-100 dark:hover:text-blue-400"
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
                </div>

                {/* Band 2: Asset Mix & Asset Type Distribution */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="lg:col-span-5">
                    <AssetAllocationChart data={overview?.assetAllocation || []} />
                  </div>
                  <div className="lg:col-span-7">
                    <InvestmentDistributionChart
                      data={overview?.investmentDistribution || []}
                    />
                  </div>
                </div>

                {/* Band 3: Recent Transactions & Recent Clients */}
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                  <section
                    aria-label="Recent Transactions"
                    className="flex h-full flex-col rounded-xl border border-slate-200 bg-white xl:col-span-8 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-baseline justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                      <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
                        Recent Transactions
                      </h2>
                      <Link
                        to="/investments"
                        className="inline-flex min-h-11 items-center text-xs font-medium text-[#1D4ED8] hover:underline md:min-h-7 dark:text-blue-400"
                      >
                        View all
                      </Link>
                    </div>

                    {!overview?.recentTransactions?.length ? (
                      <div className="flex flex-1 flex-col items-center justify-center gap-2 py-10 text-sm text-slate-500 dark:text-slate-400">
                        <p>No transactions recorded yet.</p>
                        <Link
                          to="/investments"
                          className="text-xs font-medium text-[#1D4ED8] hover:underline dark:text-blue-400"
                        >
                          Record a transaction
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
                                      className="block truncate text-sm font-medium text-slate-900 hover:text-[#1D4ED8] dark:text-slate-100 dark:hover:text-blue-400"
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
                                        ? 'text-[#B91C1C] dark:text-rose-400'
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
                                        ? 'text-[#B91C1C] dark:text-rose-400'
                                        : tx.transactionType === 'SIP'
                                          ? 'text-[#1D4ED8] dark:text-blue-400'
                                          : 'text-slate-600 dark:text-slate-400'
                                    }`}
                                  >
                                    {formatEnumLabel(tx.transactionType)}
                                  </span>
                                  <span className="tabular-nums">
                                    {isRedemption ? '-' : '+'}
                                    {Number(tx.units).toFixed(3)} units @{' '}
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
                              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                                <th className="px-5 py-2.5">Client</th>
                                <th className="px-3 py-2.5">Investment</th>
                                <th className="px-3 py-2.5">Type</th>
                                <th className="px-3 py-2.5">Date</th>
                                <th className="px-5 py-2.5 text-right">Amount</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                              {overview.recentTransactions.map((tx) => {
                                const isRedemption = tx.transactionType === 'REDEMPTION';
                                return (
                                  <tr
                                    key={tx.id}
                                    className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50"
                                  >
                                    <td className="max-w-40 px-5 py-3">
                                      <Link
                                        to={`/clients/${tx.clientId}`}
                                        className="block truncate font-medium text-slate-900 hover:text-[#1D4ED8] dark:text-slate-100 dark:hover:text-blue-400"
                                      >
                                        {tx.clientName}
                                      </Link>
                                    </td>
                                    <td className="px-3 py-3">
                                      <Link
                                        to={`/investments/${tx.investmentId}`}
                                        className="font-medium text-slate-900 hover:text-[#1D4ED8] dark:text-slate-100 dark:hover:text-blue-400"
                                      >
                                        {tx.investmentName}
                                      </Link>
                                      <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                                        {isRedemption ? '-' : '+'}
                                        {Number(tx.units).toFixed(3)} units @{' '}
                                        {formatCurrency(tx.pricePerUnit)}
                                      </p>
                                    </td>
                                    <td className="px-3 py-3 whitespace-nowrap">
                                      <span
                                        className={`text-xs font-semibold ${
                                          isRedemption
                                            ? 'text-[#B91C1C] dark:text-rose-400'
                                            : tx.transactionType === 'SIP'
                                              ? 'text-[#1D4ED8] dark:text-blue-400'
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
                                          ? 'text-[#B91C1C] dark:text-rose-400'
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
                    aria-label="Recently Added Clients"
                    className="flex h-full flex-col rounded-xl border border-slate-200 bg-white xl:col-span-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-baseline justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                      <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
                        Recent Clients
                      </h2>
                      <Link
                        to="/clients"
                        className="inline-flex min-h-11 items-center text-xs font-medium text-[#1D4ED8] hover:underline md:min-h-7 dark:text-blue-400"
                      >
                        View all
                      </Link>
                    </div>

                    {!overview?.recentClients?.length ? (
                      <div className="flex flex-1 flex-col items-center justify-center gap-2 px-5 py-10 text-sm text-slate-500 dark:text-slate-400">
                        <p>No clients onboarded yet.</p>
                        <Link
                          to="/clients"
                          className="text-xs font-medium text-[#1D4ED8] hover:underline dark:text-blue-400"
                        >
                          Add a client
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
                                className="block truncate text-sm font-medium text-slate-900 hover:text-[#1D4ED8] dark:text-slate-100 dark:hover:text-blue-400"
                              >
                                {client.name}
                              </Link>
                              <p className="mt-0.5 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                                Added {formatDate(client.createdAt)}
                              </p>
                            </div>

                            <div className="shrink-0 text-right text-xs tabular-nums">
                              <p className="font-medium text-slate-900 dark:text-slate-100">
                                {pluralize(client.investmentCount, 'holding')}
                              </p>
                              <p className="mt-0.5 font-medium text-[#1D4ED8] dark:text-blue-400">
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
