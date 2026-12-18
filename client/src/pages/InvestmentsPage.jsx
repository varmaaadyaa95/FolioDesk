import { useLanguage, usePageTitle } from '../i18n/useLanguage';
import RowActions from '../components/RowActions';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownUp, Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import InvestmentFormModal from '../components/InvestmentFormModal';
import TransactionFormModal from '../components/TransactionFormModal';
import UndoToast from '../components/UndoToast';
import { ErrorState, LoadingState } from '../components/StateFeedback';
import { usePreferences } from '../context/usePreferences';
import { useDeferredDelete } from '../hooks/useDeferredDelete';
import { fetchClients } from '../services/clientService';
import {
  createInvestment,
  createTransaction,
  deleteInvestment,
  fetchInvestments,
  fetchTransactions,
  updateInvestment,
} from '../services/investmentService';

export default function InvestmentsPage() {
  const { t, formatEnumLabel, formatDate } = useLanguage();
  const { formatCurrency } = usePreferences();
  const [clients, setClients] = useState([]);
  const [investments, setInvestments] = useState([]);
  const [transactions, setTransactions] = useState([]);

  const [invFilters, setInvFilters] = useState({
    search: '',
    clientId: '',
    category: '',
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });

  const [txFilters, setTxFilters] = useState({
    search: '',
    clientId: '',
    transactionType: '',
    sortBy: 'date',
    sortOrder: 'desc',
  });

  const [loadingInvestments, setLoadingInvestments] = useState(true);
  const [loadingTransactions, setLoadingTransactions] = useState(true);
  const [error, setError] = useState('');

  const [investmentModalOpen, setInvestmentModalOpen] = useState(false);
  const [editingInvestment, setEditingInvestment] = useState(null);
  const [savingInvestment, setSavingInvestment] = useState(false);

  const [transactionModalOpen, setTransactionModalOpen] = useState(false);
  const [txDefaults, setTxDefaults] = useState({ clientId: '', investmentId: '' });
  const [savingTransaction, setSavingTransaction] = useState(false);

  const { pendingToast, scheduleDelete, undoDelete, dismissToast } = useDeferredDelete({
    onCommit: async (entry) => {
      await deleteInvestment(entry.item.id);
    },
    onRestore: (entry) => {
      setInvestments((prev) => {
        if (prev.some((inv) => inv.id === entry.item.id)) return prev;
        const next = [...prev];
        const insertAt = Math.min(Math.max(0, entry.index), next.length);
        next.splice(insertAt, 0, entry.item);
        return next;
      });
      if (entry.removedTransactions?.length) {
        setTransactions((prev) => {
          const next = [...prev];
          for (const { tx, index: txIndex } of entry.removedTransactions) {
            if (!next.some((existing) => existing.id === tx.id)) {
              const insertAt = Math.min(Math.max(0, txIndex), next.length);
              next.splice(insertAt, 0, tx);
            }
          }
          return next;
        });
      }
    },
    onError: (message) => {
      setError(message);
    },
  });

  function handleRequestDeleteInvestment(inv) {
    const index = investments.findIndex((item) => item.id === inv.id);
    if (index === -1) return;

    const removedTransactions = [];
    transactions.forEach((tx, txIndex) => {
      if (tx.investmentId === inv.id) {
        removedTransactions.push({ tx, index: txIndex });
      }
    });

    setError('');
    setInvestments((prev) => prev.filter((item) => item.id !== inv.id));
    if (removedTransactions.length > 0) {
      setTransactions((prev) => prev.filter((tx) => tx.investmentId !== inv.id));
    }

    scheduleDelete({
      message: t('Deleted {name}', { name: inv.investmentName }),
      item: inv,
      index,
      removedTransactions,
    });
  }

  usePageTitle(t('Investments & Transactions'));

  useEffect(() => {
    let active = true;
    async function loadClientsList() {
      try {
        const list = await fetchClients();
        if (active) setClients(list);
      } catch (err) {
        if (active) setError(err.message);
      }
    }
    loadClientsList();
    return () => {
      active = false;
    };
  }, []);

  const loadInvestments = useCallback(async (filters) => {
    setLoadingInvestments(true);
    try {
      const data = await fetchInvestments(filters);
      setInvestments(data);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingInvestments(false);
    }
  }, []);

  const loadTransactions = useCallback(async (filters) => {
    setLoadingTransactions(true);
    try {
      const data = await fetchTransactions(filters);
      setTransactions(data);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingTransactions(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadInvestments(invFilters);
    }, 200);
    return () => clearTimeout(timer);
  }, [invFilters, loadInvestments]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadTransactions(txFilters);
    }, 200);
    return () => clearTimeout(timer);
  }, [txFilters, loadTransactions]);

  async function handleSaveInvestment(payload) {
    setSavingInvestment(true);
    try {
      if (editingInvestment) {
        await updateInvestment(editingInvestment.id, payload);
      } else {
        await createInvestment(payload);
      }
      setInvestmentModalOpen(false);
      setEditingInvestment(null);
      await Promise.all([loadInvestments(invFilters), loadTransactions(txFilters)]);
    } finally {
      setSavingInvestment(false);
    }
  }

  async function handleRecordTransaction(payload) {
    setSavingTransaction(true);
    try {
      await createTransaction(payload);
      setTransactionModalOpen(false);
      setTxDefaults({ clientId: '', investmentId: '' });
      await Promise.all([loadInvestments(invFilters), loadTransactions(txFilters)]);
    } finally {
      setSavingTransaction(false);
    }
  }

  function openNewInvestmentModal() {
    setEditingInvestment(null);
    setInvestmentModalOpen(true);
  }

  function openEditInvestmentModal(inv) {
    setEditingInvestment(inv);
    setInvestmentModalOpen(true);
  }

  function openTransactionModal(clientId = '', investmentId = '') {
    setTxDefaults({ clientId, investmentId });
    setTransactionModalOpen(true);
  }

  const inputClass =
    'rounded-lg border border-slate-200 bg-canvas px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-500 focus:border-accent focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:bg-slate-900';
  const selectClass =
    'rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-accent dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200';

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-100">
            {t('Investments & transactions')}
          </h1>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => openTransactionModal()}
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-canvas dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {t('Record Transaction')}
            </button>
            <button
              type="button"
              onClick={openNewInvestmentModal}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-action px-4 py-2 text-sm font-semibold text-on-action transition hover:bg-action/85"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t('Add Investment')}
            </button>
          </div>
        </div>

        {error && (
          <ErrorState
            title={t('Unable to load investments')}
            message={error}
            onRetry={() => {
              loadInvestments(invFilters);
              loadTransactions(txFilters);
            }}
          />
        )}

        {/* Section 1: Investment Holdings List */}
        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t('Investment List')}
            </h2>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
              <input
                type="search"
                value={invFilters.search}
                onChange={(e) =>
                  setInvFilters((prev) => ({ ...prev, search: e.target.value }))
                }
                placeholder={t('Search holdings or clients...')}
                aria-label={t('Search investments')}
                className={`w-full sm:w-64 lg:w-72 ${inputClass}`}
              />

              <select
                value={invFilters.clientId}
                onChange={(e) =>
                  setInvFilters((prev) => ({ ...prev, clientId: e.target.value }))
                }
                aria-label={t('Filter investments by client')}
                className={selectClass}
              >
                <option value="">{t('All Clients')}</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                value={invFilters.category}
                onChange={(e) =>
                  setInvFilters((prev) => ({ ...prev, category: e.target.value }))
                }
                aria-label={t('Filter investments by category')}
                className={selectClass}
              >
                <option value="">{t('All Categories')}</option>
                <option value="EQUITY">{t('Equity')}</option>
                <option value="DEBT">{t('Debt')}</option>
              </select>

              <div className="flex items-center gap-1.5">
                <select
                  value={invFilters.sortBy}
                  onChange={(e) =>
                    setInvFilters((prev) => ({ ...prev, sortBy: e.target.value }))
                  }
                  aria-label={t('Sort investments by')}
                  className={`flex-1 ${selectClass}`}
                >
                  <option value="createdAt">{t('Sort: Recent')}</option>
                  <option value="investmentName">{t('Sort: Name')}</option>
                  <option value="clientName">{t('Sort: Client')}</option>
                  <option value="totalInvested">{t('Sort: Invested')}</option>
                  <option value="currentValue">{t('Sort: Current Value')}</option>
                  <option value="gainLoss">{t('Sort: Gain/Loss')}</option>
                  <option value="totalUnits">{t('Sort: Units')}</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setInvFilters((prev) => ({
                      ...prev,
                      sortOrder: prev.sortOrder === 'asc' ? 'desc' : 'asc',
                    }))
                  }
                  title={t('Sort order: {order}', { order: t(invFilters.sortOrder.toUpperCase()) })}
                  aria-label={t('Toggle investment sort order')}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-canvas dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <ArrowDownUp className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {loadingInvestments ? (
            <div className="p-6">
              <LoadingState message={t('Loading investments...')} />
            </div>
          ) : investments.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              {t('No investments match the current filters.')}
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-canvas text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                      <th className="px-5 py-3">{t('Investment')}</th>
                      <th className="px-4 py-3">{t('Client')}</th>
                      <th className="px-4 py-3">{t('Category')}</th>
                      <th className="px-4 py-3 text-right">{t('Invested')}</th>
                      <th className="px-4 py-3 text-right">{t('Units')}</th>
                      <th className="px-4 py-3 text-right">{t('Current Value')}</th>
                      <th className="px-4 py-3 text-right">{t('Gain / Loss')}</th>
                      <th className="px-4 py-3 text-right">{t('Est. Trail')}</th>
                      <th className="px-5 py-3 text-right">{t('Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {investments.map((inv) => {
                      const isPositive = inv.gainLoss > 0;
                      const isNegative = inv.gainLoss < 0;
                      return (
                        <tr
                          key={inv.id}
                          className="hover:bg-canvas dark:hover:bg-slate-800/50"
                        >
                          <td className="px-5 py-3.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                to={`/investments/${inv.id}`}
                                className="font-semibold text-slate-900 hover:text-accent dark:text-slate-100"
                              >
                                {inv.investmentName}
                              </Link>
                              <span
                                className={`inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                                  inv.planType === 'REGULAR'
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-400'
                                    : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                                }`}
                              >
                                {inv.planType === 'REGULAR' ? t('REGULAR') : t('DIRECT')}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {t(inv.assetType)}
                              {inv.folioNumber ? ` · ${inv.folioNumber}` : ''}
                            </p>
                          </td>
                          <td className="px-4 py-3.5">
                            <Link
                              to={`/clients/${inv.clientId}`}
                              className="text-sm font-medium text-slate-700 hover:text-accent dark:text-slate-300"
                            >
                              {inv.clientName}
                            </Link>
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`text-xs font-semibold ${
                                inv.category === 'EQUITY'
                                  ? 'text-accent'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              {formatEnumLabel(inv.category)}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
                            {formatCurrency(inv.totalInvestedAmount)}
                          </td>
                          <td className="px-4 py-3.5 text-right text-xs tabular-nums text-slate-700 dark:text-slate-300">
                            {inv.totalUnits.toFixed(4)}
                          </td>
                          <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                            {formatCurrency(inv.currentValue)}
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums">
                            <p
                              className={`font-semibold ${
                                isPositive
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : isNegative
                                    ? 'text-red-700 dark:text-rose-400'
                                    : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {isPositive ? '+' : ''}
                              {formatCurrency(inv.gainLoss)}
                            </p>
                            <p
                              className={`text-xs ${
                                isPositive
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : isNegative
                                    ? 'text-red-700 dark:text-rose-400'
                                    : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {isPositive ? '+' : ''}
                              {inv.gainLossPercent.toFixed(2)}%
                            </p>
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums">
                            {inv.planType === 'REGULAR' ? (
                              <>
                                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                  {formatCurrency(inv.estimatedAnnualTrailCommission)}{t('/yr')}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {Number(inv.trailCommissionRate || 0).toFixed(2)}{t('% p.a.')}
                                </p>
                              </>
                            ) : (
                              <span className="text-xs text-slate-400 dark:text-slate-500">—</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            <RowActions label={inv.investmentName}>
                              <Link
                                to={`/investments/${inv.id}`}
                              >
                                <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                {t('View')}
                              </Link>
                              <button
                                type="button"
                                onClick={() => openEditInvestmentModal(inv)}
                              >
                                <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                {t('Edit')}
                              </button>
                              <button
                                type="button"
                                onClick={() => openTransactionModal(inv.clientId, inv.id)}
                              >
                                <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                {t('Record transaction')}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRequestDeleteInvestment(inv)}
                              >
                                <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                {t('Delete')}
                              </button>
                            </RowActions>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
                {investments.map((inv) => {
                  const isPositive = inv.gainLoss > 0;
                  const isNegative = inv.gainLoss < 0;
                  return (
                    <div key={inv.id} className="space-y-2.5 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link
                              to={`/investments/${inv.id}`}
                              className="text-sm font-semibold text-slate-900 hover:text-accent dark:text-slate-100"
                            >
                              {inv.investmentName}
                            </Link>
                            <span
                              className={`inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                                inv.planType === 'REGULAR'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-400'
                                  : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                              }`}
                            >
                              {inv.planType === 'REGULAR' ? t('REGULAR') : t('DIRECT')}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {inv.clientName} · {t(inv.assetType)}
                          </p>
                        </div>
                        <span
                          className={`text-xs font-semibold ${
                            inv.category === 'EQUITY'
                              ? 'text-accent'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {formatEnumLabel(inv.category)}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded-lg bg-canvas p-3 text-xs tabular-nums dark:bg-slate-950">
                        <div>
                          <p className="text-slate-500 dark:text-slate-400">{t('Invested')}</p>
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {formatCurrency(inv.totalInvestedAmount)}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500 dark:text-slate-400">{t('Current Value')}</p>
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {formatCurrency(inv.currentValue)}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500 dark:text-slate-400">{t('Units')}</p>
                          <p className="font-medium text-slate-800 dark:text-slate-200">
                            {inv.totalUnits.toFixed(4)}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500 dark:text-slate-400">{t('Gain / Loss')}</p>
                          <p
                            className={`font-semibold ${
                              isPositive
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : isNegative
                                  ? 'text-red-700 dark:text-rose-400'
                                  : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {isPositive ? '+' : ''}
                            {formatCurrency(inv.gainLoss)} ({inv.gainLossPercent.toFixed(1)}%)
                          </p>
                        </div>
                        {inv.planType === 'REGULAR' && (
                          <div className="col-span-2 border-t border-slate-200 pt-2 dark:border-slate-800">
                            <p className="text-slate-500 dark:text-slate-400">
                              {t('Est. Trail Revenue (')}{Number(inv.trailCommissionRate || 0).toFixed(2)}{t('% p.a.)')}
                            </p>
                            <p className="font-semibold text-emerald-700 dark:text-emerald-400">
                              {formatCurrency(inv.estimatedAnnualTrailCommission)}{t('/yr')}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <Link
                          to={`/investments/${inv.id}`}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {t('View')}
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEditInvestmentModal(inv)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {t('Edit')}
                        </button>
                        <button
                          type="button"
                          onClick={() => openTransactionModal(inv.clientId, inv.id)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {t('Transaction')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRequestDeleteInvestment(inv)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-red-200 bg-red-50/60 px-2.5 py-1 text-xs font-medium text-red-600 transition-colors hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400 dark:hover:bg-red-950/60"
                        >
                          <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {t('Delete')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {/* Section 2: Transaction History Table */}
        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t('Transaction History')}
            </h2>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
              <input
                type="search"
                value={txFilters.search}
                onChange={(e) =>
                  setTxFilters((prev) => ({ ...prev, search: e.target.value }))
                }
                placeholder={t('Search transactions...')}
                aria-label={t('Search transactions')}
                className={`w-full sm:w-56 ${inputClass}`}
              />

              <select
                value={txFilters.clientId}
                onChange={(e) =>
                  setTxFilters((prev) => ({ ...prev, clientId: e.target.value }))
                }
                aria-label={t('Filter transactions by client')}
                className={selectClass}
              >
                <option value="">{t('All Clients')}</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                value={txFilters.transactionType}
                onChange={(e) =>
                  setTxFilters((prev) => ({ ...prev, transactionType: e.target.value }))
                }
                aria-label={t('Filter transactions by type')}
                className={selectClass}
              >
                <option value="">{t('All Types')}</option>
                <option value="PURCHASE">{t('Purchase')}</option>
                <option value="SIP">SIP</option>
                <option value="REDEMPTION">{t('Redemption')}</option>
              </select>

              <div className="flex items-center gap-1.5">
                <select
                  value={txFilters.sortBy}
                  onChange={(e) =>
                    setTxFilters((prev) => ({ ...prev, sortBy: e.target.value }))
                  }
                  aria-label={t('Sort transactions by')}
                  className={`flex-1 ${selectClass}`}
                >
                  <option value="date">{t('Sort: Date')}</option>
                  <option value="amount">{t('Sort: Amount')}</option>
                  <option value="units">{t('Sort: Units')}</option>
                  <option value="pricePerUnit">{t('Sort: Price / Unit')}</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setTxFilters((prev) => ({
                      ...prev,
                      sortOrder: prev.sortOrder === 'asc' ? 'desc' : 'asc',
                    }))
                  }
                  title={t('Sort order: {order}', { order: t(txFilters.sortOrder.toUpperCase()) })}
                  aria-label={t('Toggle transaction sort order')}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-canvas dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <ArrowDownUp className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {loadingTransactions ? (
            <div className="p-6">
              <LoadingState message={t('Loading transaction history...')} />
            </div>
          ) : transactions.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              {t('No transactions found for the current filters.')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-canvas text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                    <th className="px-5 py-3">{t('Date')}</th>
                    <th className="px-4 py-3">{t('Investment')}</th>
                    <th className="px-4 py-3">{t('Type')}</th>
                    <th className="px-4 py-3 text-right">{t('Amount')}</th>
                    <th className="px-4 py-3 text-right">{t('Units')}</th>
                    <th className="px-5 py-3 text-right">{t('Price / Unit')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {transactions.map((tx) => {
                    const isRedemption = tx.transactionType === 'REDEMPTION';
                    return (
                      <tr
                        key={tx.id}
                        className="hover:bg-canvas dark:hover:bg-slate-800/50"
                      >
                        <td className="px-5 py-3 whitespace-nowrap text-xs tabular-nums text-slate-600 dark:text-slate-400">
                          {formatDate(tx.transactionDate)}
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            to={`/investments/${tx.investmentId}`}
                            className="font-medium text-slate-900 hover:text-accent dark:text-slate-100"
                          >
                            {tx.investmentName}
                          </Link>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {tx.clientName}
                          </p>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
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
                        <td
                          className={`px-4 py-3 whitespace-nowrap text-right font-semibold tabular-nums ${
                            isRedemption
                              ? 'text-red-700 dark:text-rose-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {isRedemption ? '-' : '+'}
                          {formatCurrency(tx.amount)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-right text-xs tabular-nums text-slate-700 dark:text-slate-300">
                          {isRedemption ? '-' : '+'}
                          {tx.units.toFixed(6)}
                        </td>
                        <td className="px-5 py-3 whitespace-nowrap text-right tabular-nums text-slate-700 dark:text-slate-300">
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
      </div>

      <InvestmentFormModal
        key={editingInvestment ? `edit-inv-${editingInvestment.id}` : 'create-inv'}
        isOpen={investmentModalOpen}
        clients={clients}
        initialInvestment={editingInvestment}
        onClose={() => {
          setInvestmentModalOpen(false);
          setEditingInvestment(null);
        }}
        onSubmit={handleSaveInvestment}
        submitting={savingInvestment}
      />

      <TransactionFormModal
        key={`tx-modal-${txDefaults.clientId}-${txDefaults.investmentId}-${transactionModalOpen}`}
        isOpen={transactionModalOpen}
        clients={clients}
        investments={investments}
        defaultClientId={txDefaults.clientId}
        defaultInvestmentId={txDefaults.investmentId}
        onClose={() => {
          setTransactionModalOpen(false);
          setTxDefaults({ clientId: '', investmentId: '' });
        }}
        onSubmit={handleRecordTransaction}
        submitting={savingTransaction}
      />
      <UndoToast
        isOpen={Boolean(pendingToast)}
        toastKey={pendingToast?.toastKey}
        message={pendingToast?.message}
        onUndo={undoDelete}
        onDismiss={dismissToast}
      />
    </AppLayout>
  );
}
