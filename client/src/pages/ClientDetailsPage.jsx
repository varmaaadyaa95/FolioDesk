import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import ClientFormModal from '../components/ClientFormModal';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import { ErrorState, LoadingState } from '../components/StateFeedback';
import { usePreferences } from '../context/usePreferences';
import { deleteClient, fetchClientById, updateClient } from '../services/clientService';
import { formatDate, formatEnumLabel } from '../utils/formatters';

export default function ClientDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { formatCurrency } = usePreferences();

  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadClientDetails = useCallback(async () => {
    try {
      const data = await fetchClientById(id);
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

    async function loadInitialDetails() {
      try {
        const data = await fetchClientById(id);
        if (active) {
          setDetails(data);
          setError('');
        }
      } catch (err) {
        if (active) {
          setError(err.message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadInitialDetails();

    return () => {
      active = false;
    };
  }, [id]);

  async function handleUpdateClient(payload) {
    setSubmitting(true);
    try {
      await updateClient(id, payload);
      setEditModalOpen(false);
      await loadClientDetails();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteClient() {
    setDeleting(true);
    try {
      await deleteClient(id);
      navigate('/clients', { replace: true });
    } catch (err) {
      setError(err.message);
      setDeleteModalOpen(false);
      setDeleting(false);
    }
  }

  const client = details?.client;
  const summary = details?.summary;
  const investments = details?.investments || [];
  const investmentHistory = details?.investmentHistory || [];

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/clients"
            className="text-sm font-medium text-slate-600 transition hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          >
            ← Back to Clients
          </Link>

          {client && (
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={`/clients/${client.id}/allocation`}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-[#1D4ED8] transition hover:bg-[#EFF4FF] dark:border-slate-700 dark:bg-slate-900 dark:text-blue-400 dark:hover:bg-blue-950/50"
              >
                Asset Allocation
              </Link>
              <Link
                to={`/reports?clientId=${client.id}`}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                PDF Report
              </Link>
              <button
                type="button"
                onClick={() => setEditModalOpen(true)}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-[#F8FAFC] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Edit Client
              </button>
              <button
                type="button"
                onClick={() => setDeleteModalOpen(true)}
                className="rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-sm font-medium text-[#B91C1C] transition hover:bg-rose-50 dark:border-rose-900/60 dark:bg-slate-900 dark:text-rose-400 dark:hover:bg-rose-950/50"
              >
                Delete Client
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <LoadingState message="Loading client portfolio details..." />
        ) : error ? (
          <ErrorState title="Unable to load client details" message={error} />
        ) : (
          <>
            {/* Client Information Card */}
            <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
                <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-100">
                  {client.name}
                </h1>
                <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  Client #{client.id} · Onboarded {formatDate(client.createdAt)}
                </p>
              </div>

              <div className="mt-5 grid grid-cols-1 divide-y divide-slate-200 border-t border-slate-200 pt-4 sm:grid-cols-3 sm:divide-x sm:divide-y-0 dark:divide-slate-800 dark:border-slate-800">
                <div className="py-2 sm:py-0 sm:pr-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Email</p>
                  <p className="mt-0.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                    {client.email}
                  </p>
                </div>
                <div className="py-2 sm:px-4 sm:py-0">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Phone</p>
                  <p className="mt-0.5 text-sm font-medium tabular-nums text-slate-900 dark:text-slate-100">
                    {client.phone}
                  </p>
                </div>
                <div className="py-2 sm:pl-4 sm:py-0">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Date of Birth</p>
                  <p className="mt-0.5 text-sm font-medium tabular-nums text-slate-900 dark:text-slate-100">
                    {formatDate(client.dateOfBirth)}
                  </p>
                </div>
              </div>
            </section>

            {/* Unified Summary Strip */}
            <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x dark:divide-slate-800">
                <div className="p-5 sm:border-b sm:border-r sm:border-slate-200 lg:border-b-0 lg:border-r-0 dark:sm:border-slate-800">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Total Investments
                  </p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {summary.totalInvestments}
                  </p>
                </div>

                <div className="p-5 sm:border-b sm:border-slate-200 lg:border-b-0 dark:sm:border-slate-800">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Total Invested
                  </p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(summary.totalInvestedAmount)}
                  </p>
                </div>

                <div className="p-5 sm:border-r sm:border-slate-200 lg:border-r-0 dark:sm:border-slate-800">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Current Portfolio Value
                  </p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#1D4ED8] dark:text-blue-400">
                    {formatCurrency(summary.currentPortfolioValue)}
                  </p>
                </div>

                <div className="p-5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Active SIP Plans
                  </p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {summary.activeSipCount}
                  </p>
                </div>
              </div>
            </section>

            {/* Current Holdings Summary */}
            <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Investment Holdings
                </h2>
              </div>

              {investments.length === 0 ? (
                <div className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  No investments recorded for this client yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                        <th className="px-6 py-3">Investment</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Folio</th>
                        <th className="px-4 py-3 text-right">Units</th>
                        <th className="px-4 py-3 text-right">Invested</th>
                        <th className="px-6 py-3 text-right">Current Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {investments.map((inv) => (
                        <tr
                          key={inv.id}
                          className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50"
                        >
                          <td className="px-6 py-3.5">
                            <Link
                              to={`/investments/${inv.id}`}
                              className="font-medium text-slate-900 hover:text-[#1D4ED8] dark:text-slate-100 dark:hover:text-blue-400"
                            >
                              {inv.investmentName}
                            </Link>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {inv.asset.assetType}
                            </p>
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`text-xs font-semibold ${
                                inv.asset.category === 'EQUITY'
                                  ? 'text-[#1D4ED8] dark:text-blue-400'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              {formatEnumLabel(inv.asset.category)}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-xs tabular-nums text-slate-600 dark:text-slate-400">
                            {inv.folioNumber || '—'}
                          </td>
                          <td className="px-4 py-3.5 text-right text-xs tabular-nums text-slate-700 dark:text-slate-300">
                            {inv.netUnits.toFixed(4)}
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
                            {formatCurrency(inv.investedAmount)}
                          </td>
                          <td className="px-6 py-3.5 text-right font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                            {formatCurrency(inv.currentValue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Investment History Ledger */}
            <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Investment History
                </h2>
              </div>

              {investmentHistory.length === 0 ? (
                <div className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  No investment transactions recorded for this client yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                        <th className="px-6 py-3">Date</th>
                        <th className="px-4 py-3">Investment</th>
                        <th className="px-4 py-3">Type</th>
                        <th className="px-4 py-3 text-right">Units</th>
                        <th className="px-4 py-3 text-right">Price / Unit</th>
                        <th className="px-6 py-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {investmentHistory.map((tx) => {
                        const isRedemption = tx.transactionType === 'REDEMPTION';
                        return (
                          <tr
                            key={tx.id}
                            className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50"
                          >
                            <td className="px-6 py-3.5 whitespace-nowrap text-xs tabular-nums text-slate-600 dark:text-slate-400">
                              {formatDate(tx.transactionDate)}
                            </td>
                            <td className="px-4 py-3.5">
                              <p className="font-medium text-slate-900 dark:text-slate-100">
                                {tx.investmentName}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {tx.assetName}
                              </p>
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
                            <td className="px-4 py-3.5 text-right text-xs tabular-nums text-slate-700 dark:text-slate-300">
                              {isRedemption ? '-' : '+'}
                              {tx.units.toFixed(4)}
                            </td>
                            <td className="px-4 py-3.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
                              {formatCurrency(tx.pricePerUnit)}
                            </td>
                            <td
                              className={`px-6 py-3.5 text-right font-semibold tabular-nums ${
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
              )}
            </section>
          </>
        )}
      </div>

      <ClientFormModal
        key={client ? `edit-detail-${client.id}` : 'edit-detail'}
        isOpen={editModalOpen}
        initialClient={client}
        onClose={() => setEditModalOpen(false)}
        onSubmit={handleUpdateClient}
        submitting={submitting}
      />

      <ConfirmDeleteModal
        isOpen={deleteModalOpen}
        title="Delete Client"
        description={
          client
            ? `Are you sure you want to delete ${client.name}? This will also remove their investments, SIP plans, and transaction records.`
            : ''
        }
        confirmLabel="Delete Client"
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteClient}
        deleting={deleting}
      />
    </AppLayout>
  );
}
