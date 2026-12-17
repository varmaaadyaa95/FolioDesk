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
import { formatDate, formatEnumLabel } from '../utils/formatters';

export default function InvestmentsPage() {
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
      message: `Deleted ${inv.investmentName}`,
      item: inv,
      index,
      removedTransactions,
    });
  }

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Investments & Transactions — FolioDesk';
    return () => {
      document.title = previousTitle;
    };
  }, []);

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
    'rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-500 focus:border-[#1D4ED8] focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:bg-slate-900';
  const selectClass =
    'rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#1D4ED8] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200';

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-100">
            Investments &amp; Transactions
          </h1>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => openTransactionModal()}
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Record Transaction
            </button>
            <button
              type="button"
              onClick={openNewInvestmentModal}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1E40AF]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Investment
            </button>
          </div>
        </div>

        {error && (
          <ErrorState
            title="Unable to load investments"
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
              Investment List
            </h2>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
              <input
                type="search"
                value={invFilters.search}
                onChange={(e) =>
                  setInvFilters((prev) => ({ ...prev, search: e.target.value }))
                }
                placeholder="Search holdings or clients..."
                aria-label="Search investments"
                className={`w-full sm:w-64 lg:w-72 ${inputClass}`}
              />

              <select
                value={invFilters.clientId}
                onChange={(e) =>
                  setInvFilters((prev) => ({ ...prev, clientId: e.target.value }))
                }
                aria-label="Filter investments by client"
                className={selectClass}
              >
                <option value="">All Clients</option>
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
                aria-label="Filter investments by category"
                className={selectClass}
              >
                <option value="">All Categories</option>
                <option value="EQUITY">Equity</option>
                <option value="DEBT">Debt</option>
              </select>

              <div className="flex items-center gap-1.5">
                <select
                  value={invFilters.sortBy}
                  onChange={(e) =>
                    setInvFilters((prev) => ({ ...prev, sortBy: e.target.value }))
                  }
                  aria-label="Sort investments by"
                  className={`flex-1 ${selectClass}`}
                >
                  <option value="createdAt">Sort: Recent</option>
                  <option value="investmentName">Sort: Name</option>
                  <option value="clientName">Sort: Client</option>
                  <option value="totalInvested">Sort: Invested</option>
                  <option value="currentValue">Sort: Current Value</option>
                  <option value="gainLoss">Sort: Gain/Loss</option>
                  <option value="totalUnits">Sort: Units</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setInvFilters((prev) => ({
                      ...prev,
                      sortOrder: prev.sortOrder === 'asc' ? 'desc' : 'asc',
                    }))
                  }
                  title={`Sort order: ${invFilters.sortOrder.toUpperCase()}`}
                  aria-label="Toggle investment sort order"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <ArrowDownUp className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {loadingInvestments ? (
            <div className="p-6">
              <LoadingState message="Loading investments..." />
            </div>
          ) : investments.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No investments match the current filters.
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                      <th className="px-5 py-3">Investment</th>
                      <th className="px-4 py-3">Client</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3 text-right">Invested</th>
                      <th className="px-4 py-3 text-right">Units</th>
                      <th className="px-4 py-3 text-right">Current Value</th>
                      <th className="px-4 py-3 text-right">Gain / Loss</th>
                      <th className="px-4 py-3 text-right">Est. Trail</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {investments.map((inv) => {
                      const isPositive = inv.gainLoss > 0;
                      const isNegative = inv.gainLoss < 0;
                      return (
                        <tr
                          key={inv.id}
                          className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50"
                        >
                          <td className="px-5 py-3.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                to={`/investments/${inv.id}`}
                                className="font-semibold text-slate-900 hover:text-[#1D4ED8] dark:text-slate-100 dark:hover:text-blue-400"
                              >
                                {inv.investmentName}
                              </Link>
                              <span
                                className={`inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                                  inv.planType === 'REGULAR'
                                    ? 'border-emerald-200 bg-emerald-50 text-[#15803D] dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-400'
                                    : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                                }`}
                              >
                                {inv.planType === 'REGULAR' ? 'REGULAR' : 'DIRECT'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {inv.assetType}
                              {inv.folioNumber ? ` · ${inv.folioNumber}` : ''}
                            </p>
                          </td>
                          <td className="px-4 py-3.5">
                            <Link
                              to={`/clients/${inv.clientId}`}
                              className="text-sm font-medium text-slate-700 hover:text-[#1D4ED8] dark:text-slate-300 dark:hover:text-blue-400"
                            >
                              {inv.clientName}
                            </Link>
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`text-xs font-semibold ${
                                inv.category === 'EQUITY'
                                  ? 'text-[#1D4ED8] dark:text-blue-400'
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
                              className={`text-xs ${
                                isPositive
                                  ? 'text-[#15803D] dark:text-emerald-400'
                                  : isNegative
                                    ? 'text-[#B91C1C] dark:text-rose-400'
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
                                <p className="text-xs font-semibold text-[#15803D] dark:text-emerald-400">
                                  {formatCurrency(inv.estimatedAnnualTrailCommission)}/yr
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {Number(inv.trailCommissionRate || 0).toFixed(2)}% p.a.
                                </p>
                              </>
                            ) : (
                              <span className="text-xs text-slate-400 dark:text-slate-500">—</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex items-center justify-end gap-1.5">
                              <Link
                                to={`/investments/${inv.id}`}
                                className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                              >
                                <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                View
                              </Link>
                              <button
                                type="button"
                                onClick={() => openEditInvestmentModal(inv)}
                                className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                              >
                                <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => openTransactionModal(inv.clientId, inv.id)}
                                className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                              >
                                <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                Tx
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRequestDeleteInvestment(inv)}
                                className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-red-200 bg-red-50/60 px-2.5 py-1 text-xs font-medium text-red-600 transition-colors hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400 dark:hover:bg-red-950/60"
                              >
                                <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                Delete
                              </button>
                            </div>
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
                              className="text-sm font-semibold text-slate-900 hover:text-[#1D4ED8] dark:text-slate-100 dark:hover:text-blue-400"
                            >
                              {inv.investmentName}
                            </Link>
                            <span
                              className={`inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                                inv.planType === 'REGULAR'
                                  ? 'border-emerald-200 bg-emerald-50 text-[#15803D] dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-400'
                                  : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                              }`}
                            >
                              {inv.planType === 'REGULAR' ? 'REGULAR' : 'DIRECT'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {inv.clientName} · {inv.assetType}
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

                      <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#F8FAFC] p-3 text-xs tabular-nums dark:bg-slate-950">
                        <div>
                          <p className="text-slate-500 dark:text-slate-400">Invested</p>
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {formatCurrency(inv.totalInvestedAmount)}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500 dark:text-slate-400">Current Value</p>
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {formatCurrency(inv.currentValue)}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500 dark:text-slate-400">Units</p>
                          <p className="font-medium text-slate-800 dark:text-slate-200">
                            {inv.totalUnits.toFixed(4)}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500 dark:text-slate-400">Gain / Loss</p>
                          <p
                            className={`font-semibold ${
                              isPositive
                                ? 'text-[#15803D] dark:text-emerald-400'
                                : isNegative
                                  ? 'text-[#B91C1C] dark:text-rose-400'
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
                              Est. Trail Revenue ({Number(inv.trailCommissionRate || 0).toFixed(2)}% p.a.)
                            </p>
                            <p className="font-semibold text-[#15803D] dark:text-emerald-400">
                              {formatCurrency(inv.estimatedAnnualTrailCommission)}/yr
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
                          View
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEditInvestmentModal(inv)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => openTransactionModal(inv.clientId, inv.id)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          Transaction
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRequestDeleteInvestment(inv)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-red-200 bg-red-50/60 px-2.5 py-1 text-xs font-medium text-red-600 transition-colors hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400 dark:hover:bg-red-950/60"
                        >
                          <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          Delete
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
              Transaction History
            </h2>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
              <input
                type="search"
                value={txFilters.search}
                onChange={(e) =>
                  setTxFilters((prev) => ({ ...prev, search: e.target.value }))
                }
                placeholder="Search transactions..."
                aria-label="Search transactions"
                className={`w-full sm:w-56 ${inputClass}`}
              />

              <select
                value={txFilters.clientId}
                onChange={(e) =>
                  setTxFilters((prev) => ({ ...prev, clientId: e.target.value }))
                }
                aria-label="Filter transactions by client"
                className={selectClass}
              >
                <option value="">All Clients</option>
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
                aria-label="Filter transactions by type"
                className={selectClass}
              >
                <option value="">All Types</option>
                <option value="PURCHASE">Purchase</option>
                <option value="SIP">SIP</option>
                <option value="REDEMPTION">Redemption</option>
              </select>

              <div className="flex items-center gap-1.5">
                <select
                  value={txFilters.sortBy}
                  onChange={(e) =>
                    setTxFilters((prev) => ({ ...prev, sortBy: e.target.value }))
                  }
                  aria-label="Sort transactions by"
                  className={`flex-1 ${selectClass}`}
                >
                  <option value="date">Sort: Date</option>
                  <option value="amount">Sort: Amount</option>
                  <option value="units">Sort: Units</option>
                  <option value="pricePerUnit">Sort: Price / Unit</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setTxFilters((prev) => ({
                      ...prev,
                      sortOrder: prev.sortOrder === 'asc' ? 'desc' : 'asc',
                    }))
                  }
                  title={`Sort order: ${txFilters.sortOrder.toUpperCase()}`}
                  aria-label="Toggle transaction sort order"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <ArrowDownUp className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {loadingTransactions ? (
            <div className="p-6">
              <LoadingState message="Loading transaction history..." />
            </div>
          ) : transactions.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No transactions found for the current filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                    <th className="px-5 py-3">Date</th>
                    <th className="px-4 py-3">Investment</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3 text-right">Units</th>
                    <th className="px-5 py-3 text-right">Price / Unit</th>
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
                        <td className="px-5 py-3 whitespace-nowrap text-xs tabular-nums text-slate-600 dark:text-slate-400">
                          {formatDate(tx.transactionDate)}
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            to={`/investments/${tx.investmentId}`}
                            className="font-medium text-slate-900 hover:text-[#1D4ED8] dark:text-slate-100 dark:hover:text-blue-400"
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
                          className={`px-4 py-3 whitespace-nowrap text-right font-semibold tabular-nums ${
                            isRedemption
                              ? 'text-[#B91C1C] dark:text-rose-400'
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
