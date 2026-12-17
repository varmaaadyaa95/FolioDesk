import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Pause, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import SipFormModal from '../components/SipFormModal';
import UndoToast from '../components/UndoToast';
import { ErrorState, LoadingState } from '../components/StateFeedback';
import { usePreferences } from '../context/usePreferences';
import { useDeferredDelete } from '../hooks/useDeferredDelete';
import { fetchClients } from '../services/clientService';
import { fetchInvestments } from '../services/investmentService';
import {
  createSipPlan,
  deleteSipPlan,
  fetchSipsOverview,
  markAllSipRemindersRead,
  markSipReminderRead,
  triggerSipReminderCheck,
  updateSipPlan,
  updateSipStatus,
} from '../services/sipService';
import { formatDate, formatEnumLabel } from '../utils/formatters';

function getStatusTextClass(status) {
  if (status === 'ACTIVE') return 'text-[#15803D] dark:text-emerald-400';
  if (status === 'PAUSED') return 'text-[#B45309] dark:text-amber-400';
  if (status === 'COMPLETED') return 'text-slate-600 dark:text-slate-400';
  return 'text-[#B91C1C] dark:text-rose-400';
}

export default function SipManagementPage() {
  const { formatCurrency } = usePreferences();
  const [overview, setOverview] = useState(null);
  const [clients, setClients] = useState([]);
  const [investments, setInvestments] = useState([]);

  const [filters, setFilters] = useState({
    search: '',
    status: '',
    frequency: '',
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSip, setEditingSip] = useState(null);
  const [saving, setSaving] = useState(false);
  const [checkingReminders, setCheckingReminders] = useState(false);
  const [statusUpdatingId, setStatusUpdatingId] = useState(null);

  const { pendingToast, scheduleDelete, undoDelete, dismissToast } = useDeferredDelete({
    onCommit: async (entry) => {
      await deleteSipPlan(entry.item.id);
    },
    onRestore: (entry) => {
      setOverview((prev) => {
        if (!prev) return prev;

        const nextSips = [...(prev.sips || [])];
        if (!nextSips.some((item) => item.id === entry.item.id)) {
          const insertAt = Math.min(Math.max(0, entry.index), nextSips.length);
          nextSips.splice(insertAt, 0, entry.item);
        }

        const nextUpcoming = [...(prev.upcomingInstallments || [])];
        if (
          entry.removedUpcoming &&
          !nextUpcoming.some((item) => item.id === entry.removedUpcoming.item.id)
        ) {
          const insertAt = Math.min(
            Math.max(0, entry.removedUpcoming.index),
            nextUpcoming.length
          );
          nextUpcoming.splice(insertAt, 0, entry.removedUpcoming.item);
        }

        const nextReminders = [...(prev.reminders || [])];
        for (const { reminder, index: remIndex } of entry.removedReminders || []) {
          if (!nextReminders.some((existing) => existing.id === reminder.id)) {
            const insertAt = Math.min(Math.max(0, remIndex), nextReminders.length);
            nextReminders.splice(insertAt, 0, reminder);
          }
        }

        return {
          ...prev,
          summary: entry.previousSummary || prev.summary,
          sips: nextSips,
          upcomingInstallments: nextUpcoming,
          reminders: nextReminders,
        };
      });
    },
    onError: (message) => {
      setError(message);
    },
  });

  function handleRequestDeleteSip(sip) {
    if (!overview) return;
    const index = (overview.sips || []).findIndex((item) => item.id === sip.id);
    if (index === -1) return;

    const upcomingList = overview.upcomingInstallments || [];
    const upcomingIdx = upcomingList.findIndex((item) => item.id === sip.id);
    const removedUpcoming =
      upcomingIdx !== -1 ? { item: upcomingList[upcomingIdx], index: upcomingIdx } : null;

    const removedReminders = [];
    (overview.reminders || []).forEach((reminder, remIndex) => {
      if (reminder.sipPlanId === sip.id) {
        removedReminders.push({ reminder, index: remIndex });
      }
    });

    const previousSummary = overview.summary;

    setError('');
    setOverview((prev) => {
      if (!prev) return prev;
      const nextReminders = (prev.reminders || []).filter((r) => r.sipPlanId !== sip.id);
      const nextUpcoming = (prev.upcomingInstallments || []).filter((u) => u.id !== sip.id);
      const nextSummary = prev.summary
        ? {
            ...prev.summary,
            totalActiveSips:
              sip.status === 'ACTIVE'
                ? Math.max(0, (prev.summary.totalActiveSips || 0) - 1)
                : prev.summary.totalActiveSips,
            unreadReminderCount: nextReminders.filter((r) => !r.isRead).length,
          }
        : prev.summary;

      return {
        ...prev,
        summary: nextSummary,
        sips: (prev.sips || []).filter((item) => item.id !== sip.id),
        upcomingInstallments: nextUpcoming,
        reminders: nextReminders,
      };
    });

    scheduleDelete({
      message: `Deleted ${sip.investmentName} SIP`,
      item: sip,
      index,
      previousSummary,
      removedUpcoming,
      removedReminders,
    });
  }

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'SIP Management — FolioDesk';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadDropdownData() {
      try {
        const [clientsList, investmentsList] = await Promise.all([
          fetchClients(),
          fetchInvestments(),
        ]);
        if (active) {
          setClients(clientsList);
          setInvestments(investmentsList);
        }
      } catch (err) {
        if (active) setError(err.message);
      }
    }
    loadDropdownData();
    return () => {
      active = false;
    };
  }, []);

  const loadSips = useCallback(async (currentFilters) => {
    setLoading(true);
    try {
      const data = await fetchSipsOverview(currentFilters);
      setOverview(data);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadSips(filters);
    }, 200);
    return () => clearTimeout(timer);
  }, [filters, loadSips]);

  async function handleSaveSip(payload) {
    setSaving(true);
    try {
      if (editingSip) {
        await updateSipPlan(editingSip.id, payload);
      } else {
        await createSipPlan(payload);
      }
      setModalOpen(false);
      setEditingSip(null);
      await loadSips(filters);
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePauseResume(sip) {
    const nextStatus = sip.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
    setStatusUpdatingId(sip.id);
    try {
      await updateSipStatus(sip.id, nextStatus);
      await loadSips(filters);
    } catch (err) {
      setError(err.message);
    } finally {
      setStatusUpdatingId(null);
    }
  }

  async function handleCheckReminders() {
    setCheckingReminders(true);
    try {
      await triggerSipReminderCheck();
      await loadSips(filters);
    } catch (err) {
      setError(err.message);
    } finally {
      setCheckingReminders(false);
    }
  }

  async function handleMarkRead(reminderId) {
    try {
      await markSipReminderRead(reminderId);
      await loadSips(filters);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleMarkAllRead() {
    try {
      await markAllSipRemindersRead();
      await loadSips(filters);
    } catch (err) {
      setError(err.message);
    }
  }

  const summary = overview?.summary || {
    totalActiveSips: 0,
    totalMonthlySipAmount: 0,
    totalSipContributions: 0,
    upcomingInstallmentCount: 0,
    unreadReminderCount: 0,
  };
  const sips = overview?.sips || [];
  const upcomingInstallments = overview?.upcomingInstallments || [];
  const recentSipTransactions = overview?.recentSipTransactions || [];
  const reminders = overview?.reminders || [];

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-100">
            SIP Management
          </h1>

          <button
            type="button"
            onClick={() => {
              setEditingSip(null);
              setModalOpen(true);
            }}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1E40AF]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create SIP Plan
          </button>
        </div>

        {error && (
          <ErrorState
            title="Unable to load SIP data"
            message={error}
            onRetry={() => loadSips(filters)}
          />
        )}

        {/* Unified Summary Strip */}
        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x dark:divide-slate-800">
            <div className="p-5 sm:border-b sm:border-r sm:border-slate-200 xl:border-b-0 xl:border-r-0 dark:sm:border-slate-800">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Active SIPs
              </p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {summary.totalActiveSips}
              </p>
            </div>

            <div className="p-5 sm:border-b sm:border-slate-200 xl:border-b-0 dark:sm:border-slate-800">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Monthly Commitment
              </p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {formatCurrency(summary.totalMonthlySipAmount)}
              </p>
            </div>

            <div className="p-5 sm:border-r sm:border-slate-200 xl:border-r-0 dark:sm:border-slate-800">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total SIP Contributions
              </p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#15803D] dark:text-emerald-400">
                {formatCurrency(summary.totalSipContributions)}
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Upcoming (30 Days)
              </p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {summary.upcomingInstallmentCount}
              </p>
            </div>
          </div>
        </section>

        {/* Reminders & Upcoming Installments Row */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col gap-3 border-b border-slate-200 pb-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
              <div className="flex items-baseline gap-2.5">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  SIP Reminders
                </h2>
                {summary.unreadReminderCount > 0 && (
                  <span className="text-xs font-semibold tabular-nums text-[#1D4ED8] dark:text-blue-400">
                    {summary.unreadReminderCount} unread
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {summary.unreadReminderCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-[#F8FAFC] dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Mark all read
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCheckReminders}
                  disabled={checkingReminders}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-[#F8FAFC] disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {checkingReminders ? 'Checking...' : 'Check Due SIPs'}
                </button>
              </div>
            </div>

            {reminders.length === 0 ? (
              <p className="py-4 text-sm text-slate-500 dark:text-slate-400">
                No SIP reminders generated for the next 14 days.
              </p>
            ) : (
              <ul className="mt-2 max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                {reminders.map((reminder) => (
                  <li
                    key={reminder.id}
                    className={`flex items-start justify-between gap-3 py-3 last:pb-0 ${
                      reminder.isRead ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {reminder.message}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        <span>Due {formatDate(reminder.dueDate)}</span>
                        <span>·</span>
                        <Link
                          to={`/sip-management/${reminder.sipPlanId}`}
                          className="font-medium text-[#1D4ED8] hover:underline dark:text-blue-400"
                        >
                          View SIP Plan
                        </Link>
                      </div>
                    </div>

                    {!reminder.isRead ? (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(reminder.id)}
                        className="shrink-0 text-xs font-semibold text-[#1D4ED8] hover:underline dark:text-blue-400"
                      >
                        Acknowledge
                      </button>
                    ) : (
                      <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                        Read
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 pb-3 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Upcoming SIP Instalments
              </h2>
            </div>

            {upcomingInstallments.length === 0 ? (
              <p className="py-4 text-sm text-slate-500 dark:text-slate-400">
                No upcoming active SIP installments.
              </p>
            ) : (
              <ul className="mt-2 max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                {upcomingInstallments.map((sip) => (
                  <li
                    key={sip.id}
                    className="flex items-center justify-between gap-3 py-3 last:pb-0"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/sip-management/${sip.id}`}
                        className="block truncate text-sm font-semibold text-slate-900 hover:text-[#1D4ED8] dark:text-slate-100 dark:hover:text-blue-400"
                      >
                        {sip.clientName}
                      </Link>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {sip.investmentName}
                      </p>
                      <p className="mt-0.5 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {formatDate(sip.nextDueDate)} · {formatEnumLabel(sip.frequency)}
                      </p>
                    </div>

                    <div className="shrink-0 text-right tabular-nums">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {formatCurrency(sip.installmentAmount)}
                      </p>
                      <p
                        className={`mt-0.5 text-xs font-medium ${
                          sip.daysUntilDue === 0
                            ? 'font-semibold text-[#B45309] dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {sip.daysUntilDue === 0 ? 'Due today' : `In ${sip.daysUntilDue}d`}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* All SIP Plans Table */}
        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              All SIP Plans
            </h2>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="search"
                value={filters.search}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, search: e.target.value }))
                }
                placeholder="Search client or fund..."
                aria-label="Search SIP plans"
                className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-500 focus:border-[#1D4ED8] focus:bg-white sm:w-56 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:bg-slate-900"
              />

              <select
                value={filters.status}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, status: e.target.value }))
                }
                aria-label="Filter SIPs by status"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#1D4ED8] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="PAUSED">Paused</option>
                <option value="COMPLETED">Completed</option>
              </select>

              <select
                value={filters.frequency}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, frequency: e.target.value }))
                }
                aria-label="Filter SIPs by frequency"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#1D4ED8] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="">All Frequencies</option>
                <option value="MONTHLY">Monthly</option>
                <option value="WEEKLY">Weekly</option>
                <option value="QUARTERLY">Quarterly</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="p-6">
              <LoadingState message="Loading SIP plans..." />
            </div>
          ) : sips.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No SIP plans found for the selected filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                    <th className="px-5 py-3">Client &amp; Investment</th>
                    <th className="px-4 py-3">Frequency</th>
                    <th className="px-4 py-3 text-right">SIP Amount</th>
                    <th className="px-4 py-3">Next Instalment</th>
                    <th className="px-4 py-3 text-right">Total Contributed</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sips.map((sip) => (
                    <tr
                      key={sip.id}
                      className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50"
                    >
                      <td className="px-5 py-3.5">
                        <Link
                          to={`/sip-management/${sip.id}`}
                          className="font-semibold text-slate-900 hover:text-[#1D4ED8] dark:text-slate-100 dark:hover:text-blue-400"
                        >
                          {sip.investmentName}
                        </Link>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {sip.clientName} · {formatEnumLabel(sip.assetCategory)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700 dark:text-slate-300">
                        {formatEnumLabel(sip.frequency)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatCurrency(sip.installmentAmount)}
                      </td>
                      <td className="px-4 py-3.5 text-xs tabular-nums text-slate-600 dark:text-slate-400">
                        {sip.nextDueDate ? formatDate(sip.nextDueDate) : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-right font-medium tabular-nums text-[#15803D] dark:text-emerald-400">
                        {formatCurrency(sip.totalContributions)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`text-xs font-semibold ${getStatusTextClass(sip.status)}`}>
                          {formatEnumLabel(sip.status)}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            to={`/sip-management/${sip.id}`}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                          >
                            <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            Details
                          </Link>
                          {(sip.status === 'ACTIVE' || sip.status === 'PAUSED') && (
                            <button
                              type="button"
                              disabled={statusUpdatingId === sip.id}
                              onClick={() => handleTogglePauseResume(sip)}
                              className={
                                sip.status === 'ACTIVE'
                                  ? 'inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-amber-200 bg-amber-50/60 px-2.5 py-1 text-xs font-medium text-amber-700 transition-colors hover:bg-amber-100 disabled:opacity-60 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-400 dark:hover:bg-amber-950/60'
                                  : 'inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-emerald-200 bg-emerald-50/60 px-2.5 py-1 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-100 disabled:opacity-60 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-400 dark:hover:bg-emerald-950/60'
                              }
                            >
                              {sip.status === 'ACTIVE' ? (
                                <>
                                  <Pause className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  Pause
                                </>
                              ) : (
                                <>
                                  <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  Resume
                                </>
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSip(sip);
                              setModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                          >
                            <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRequestDeleteSip(sip)}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-red-200 bg-red-50/60 px-2.5 py-1 text-xs font-medium text-red-600 transition-colors hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400 dark:hover:bg-red-950/60"
                          >
                            <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Recently Recorded SIP Transactions */}
        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Recently Recorded SIP Transactions
            </h2>
          </div>

          {recentSipTransactions.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No SIP transactions recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                    <th className="px-5 py-3">Date</th>
                    <th className="px-4 py-3">Client</th>
                    <th className="px-4 py-3">Investment</th>
                    <th className="px-4 py-3 text-right">Units</th>
                    <th className="px-4 py-3 text-right">Price / Unit</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recentSipTransactions.map((tx) => (
                    <tr
                      key={tx.id}
                      className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50"
                    >
                      <td className="px-5 py-3 whitespace-nowrap text-xs tabular-nums text-slate-600 dark:text-slate-400">
                        {formatDate(tx.transactionDate)}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                        <Link
                          to={`/clients/${tx.clientId}`}
                          className="hover:text-[#1D4ED8] dark:hover:text-blue-400"
                        >
                          {tx.clientName}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                        <Link
                          to={`/investments/${tx.investmentId}`}
                          className="hover:text-[#1D4ED8] dark:hover:text-blue-400"
                        >
                          {tx.investmentName}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-right text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        {tx.units.toFixed(4)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-700 dark:text-slate-300">
                        {formatCurrency(tx.pricePerUnit)}
                      </td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums text-[#15803D] dark:text-emerald-400">
                        {formatCurrency(tx.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <SipFormModal
        key={editingSip ? `edit-sip-${editingSip.id}` : `create-sip-${modalOpen}`}
        isOpen={modalOpen}
        clients={clients}
        investments={investments}
        initialSip={editingSip}
        onClose={() => {
          setModalOpen(false);
          setEditingSip(null);
        }}
        onSubmit={handleSaveSip}
        submitting={saving}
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
