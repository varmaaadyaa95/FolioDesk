import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import InvestmentFormModal from '../components/InvestmentFormModal';
import TransactionFormModal from '../components/TransactionFormModal';
import { ErrorState, LoadingState } from '../components/StateFeedback';
import { usePreferences } from '../context/usePreferences';
import {
  createTransaction,
  fetchInvestmentById,
  updateInvestment,
} from '../services/investmentService';
import { formatDate, formatEnumLabel } from '../utils/formatters';

export default function InvestmentDetailsPage() {
  const { id } = useParams();
  const { formatCurrency } = usePreferences();

  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [savingTx, setSavingTx] = useState(false);

  const reloadInvestment = useCallback(async () => {
    try {
      const data = await fetchInvestmentById(id);
      setDetails(data);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    async function loadInitial() {
      try {
        const data = await fetchInvestmentById(id);
        if (active) {
          setDetails(data);
          setError('');
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadInitial();
    return () => {
      active = false;
    };
  }, [id]);

  async function handleUpdateInvestment(payload) {
    setSavingEdit(true);
    try {
      await updateInvestment(id, payload);
      setEditModalOpen(false);
      await reloadInvestment();
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleAddTransaction(payload) {
    setSavingTx(true);
    try {
      await createTransaction(payload);
      setTxModalOpen(false);
      await reloadInvestment();
    } finally {
      setSavingTx(false);
    }
  }

  const inv = details?.investment;
  const transactions = details?.transactions || [];
  const isPositive = (inv?.gainLoss ?? 0) > 0;
  const isNegative = (inv?.gainLoss ?? 0) < 0;

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/investments"
            className="text-sm font-medium text-slate-600 transition hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          >
            ← Back to Investments
          </Link>

          {inv && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditModalOpen(true)}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Edit Info
              </button>
              <button
                type="button"
                onClick={() => setTxModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#1E40AF]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Record Transaction
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <LoadingState message="Loading investment details..." />
        ) : error ? (
          <ErrorState title="Unable to load investment" message={error} />
        ) : (
          <>
            <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-100">
                      {inv.investmentName}
                    </h1>
                    <span
                      className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                        inv.planType === 'REGULAR'
                          ? 'border-emerald-200 bg-emerald-50 text-[#15803D] dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-400'
                          : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {inv.planType === 'REGULAR' ? 'REGULAR PLAN' : 'DIRECT PLAN'}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    <Link
                      to={`/clients/${inv.clientId}`}
                      className="font-semibold text-[#1D4ED8] hover:underline dark:text-blue-400"
                    >
                      {inv.clientName}
                    </Link>{' '}
                    · {inv.assetType}
                    {inv.folioNumber ? ` · Folio ${inv.folioNumber}` : ''}
                    {inv.planType === 'REGULAR' &&
                      ` · ${Number(inv.trailCommissionRate || 0).toFixed(2)}% p.a. trail (Est. ${formatCurrency(inv.estimatedAnnualTrailCommission)}/yr)`}
                  </p>
                </div>

                <span
                  className={`text-xs font-semibold ${
                    inv.category === 'EQUITY'
                      ? 'text-[#1D4ED8] dark:text-blue-400'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {formatEnumLabel(inv.category)}
                </span>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x dark:divide-slate-800">
                <div className="p-5 sm:border-b sm:border-r sm:border-slate-200 lg:border-b-0 lg:border-r-0 dark:sm:border-slate-800">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Total Invested
                  </p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(inv.totalInvestedAmount)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Remaining cost basis
                  </p>
                </div>

                <div className="p-5 sm:border-b sm:border-slate-200 lg:border-b-0 dark:sm:border-slate-800">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Total Units
                  </p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {inv.totalUnits.toFixed(4)}
                  </p>
                  <p className="mt-1 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    Latest NAV: {formatCurrency(inv.currentPrice)}
                  </p>
                </div>

                <div className="p-5 sm:border-r sm:border-slate-200 lg:border-r-0 dark:sm:border-slate-800">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Current Value
                  </p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(inv.currentValue)}
                  </p>
                  <p className="mt-1 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {inv.transactionCount} recorded transactions
                  </p>
                </div>

                <div className="p-5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Gain / Loss
                  </p>
                  <p
                    className={`mt-1.5 text-2xl font-bold tabular-nums ${
                      isPositive
                        ? 'text-[#15803D] dark:text-emerald-400'
                        : isNegative
                          ? 'text-[#B91C1C] dark:text-rose-400'
                          : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {isPositive ? '+' : ''}
                    {formatCurrency(inv.gainLoss)}
                  </p>
                  <p
                    className={`mt-1 text-xs font-medium tabular-nums ${
                      isPositive
                        ? 'text-[#15803D] dark:text-emerald-400'
                        : isNegative
                          ? 'text-[#B91C1C] dark:text-rose-400'
                          : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {isPositive ? '+' : ''}
                    {inv.gainLossPercent.toFixed(2)}% unrealized
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Transaction History
                </h2>
              </div>

              {transactions.length === 0 ? (
                <div className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  No transactions recorded yet. Click &ldquo;Record Transaction&rdquo; to add the
                  first purchase or SIP installment.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                        <th className="px-6 py-3">Date</th>
                        <th className="px-4 py-3">Type</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                        <th className="px-4 py-3 text-right">Units</th>
                        <th className="px-6 py-3 text-right">Price / Unit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {transactions.map((tx) => {
                        const isRedemption = tx.transactionType === 'REDEMPTION';
                        return (
                          <tr
                            key={tx.id}
                            className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50"
                          >
                            <td className="px-6 py-3.5 text-xs tabular-nums text-slate-600 dark:text-slate-400">
                              {formatDate(tx.transactionDate)}
                            </td>
                            <td className="px-4 py-3.5">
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
                            <td
                              className={`px-4 py-3.5 text-right font-semibold tabular-nums ${
                                isRedemption
                                  ? 'text-[#B91C1C] dark:text-rose-400'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {isRedemption ? '-' : '+'}
                              {formatCurrency(tx.amount)}
                            </td>
                            <td className="px-4 py-3.5 text-right text-xs tabular-nums text-slate-700 dark:text-slate-300">
                              {isRedemption ? '-' : '+'}
                              {tx.units.toFixed(6)}
                            </td>
                            <td className="px-6 py-3.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
                              {formatCurrency(tx.pricePerUnit)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>

      <InvestmentFormModal
        key={inv ? `edit-inv-detail-${inv.id}` : 'edit-inv-detail'}
        isOpen={editModalOpen}
        initialInvestment={inv}
        onClose={() => setEditModalOpen(false)}
        onSubmit={handleUpdateInvestment}
        submitting={savingEdit}
      />

      {inv && (
        <TransactionFormModal
          key={`tx-detail-${inv.id}-${txModalOpen}`}
          isOpen={txModalOpen}
          clients={[{ id: inv.clientId, name: inv.clientName }]}
          investments={[inv]}
          defaultClientId={inv.clientId}
          defaultInvestmentId={inv.id}
          onClose={() => setTxModalOpen(false)}
          onSubmit={handleAddTransaction}
          submitting={savingTx}
        />
      )}
    </AppLayout>
  );
}
