import { useLanguage, usePageTitle } from '../i18n/useLanguage';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import SipFormModal from '../components/SipFormModal';
import TransactionFormModal from '../components/TransactionFormModal';
import { ErrorState, LoadingState } from '../components/StateFeedback';
import { usePreferences } from '../context/usePreferences';
import { createTransaction } from '../services/investmentService';
import { fetchSipById, updateSipPlan, updateSipStatus } from '../services/sipService';

export default function SipDetailsPage() {
  const { t, formatEnumLabel, formatDate } = useLanguage();
  usePageTitle(t('SIP details'));
  const { id } = useParams();
  const { formatCurrency } = usePreferences();

  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [savingTx, setSavingTx] = useState(false);

  const reloadSip = useCallback(async () => {
    try {
      const data = await fetchSipById(id);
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
        const data = await fetchSipById(id);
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

  async function handleToggleStatus() {
    if (!details?.sip) return;
    const nextStatus = details.sip.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
    try {
      await updateSipStatus(id, nextStatus);
      await reloadSip();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpdateSip(payload) {
    setSavingEdit(true);
    try {
      await updateSipPlan(id, payload);
      setEditModalOpen(false);
      await reloadSip();
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleRecordInstallment(payload) {
    setSavingTx(true);
    try {
      await createTransaction(payload);
      setTxModalOpen(false);
      await reloadSip();
    } finally {
      setSavingTx(false);
    }
  }

  const sip = details?.sip;
  const upcomingDates = details?.upcomingDates || [];
  const transactions = details?.transactions || [];

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/sip-management"
            className="text-sm font-medium text-slate-600 transition hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          >
            {t('← Back to SIP Management')}
          </Link>

          {sip && (
            <div className="flex flex-wrap items-center gap-2">
              {(sip.status === 'ACTIVE' || sip.status === 'PAUSED') && (
                <button
                  type="button"
                  onClick={handleToggleStatus}
                  className={`rounded-lg border px-3.5 py-2 text-sm font-medium ${
                    sip.status === 'ACTIVE'
                      ? 'border-amber-200 bg-amber-50 text-[#B45309] hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/70'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70'
                  }`}
                >
                  {sip.status === 'ACTIVE' ? t('Pause SIP') : t('Resume SIP')}
                </button>
              )}
              <button
                type="button"
                onClick={() => setEditModalOpen(true)}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-canvas dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {t('Edit Plan')}
              </button>
              <button
                type="button"
                onClick={() => setTxModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-action px-3.5 py-2 text-sm font-semibold text-on-action hover:bg-action/85"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {t('Record SIP Transaction')}
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <LoadingState message={t('Loading SIP details...')} />
        ) : error ? (
          <ErrorState title={t('Unable to load SIP details')} message={error} />
        ) : (
          <>
            <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
                <div>
                  <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-100">
                    {sip.investmentName}
                  </h1>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    <Link
                      to={`/clients/${sip.clientId}`}
                      className="font-semibold text-accent hover:underline"
                    >
                      {sip.clientName}
                    </Link>{' '}
                    · {formatEnumLabel(sip.assetCategory)} ({t(sip.assetType)})
                  </p>
                </div>

                <span
                  className={`text-xs font-semibold ${
                    sip.status === 'ACTIVE'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : sip.status === 'PAUSED'
                        ? 'text-[#B45309] dark:text-amber-400'
                        : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {formatEnumLabel(sip.status)}
                </span>
              </div>

              <div className="mt-5 grid grid-cols-1 divide-y divide-slate-200 border-t border-slate-200 pt-4 sm:grid-cols-4 sm:divide-x sm:divide-y-0 dark:divide-slate-800 dark:border-slate-800">
                <div className="py-2 sm:py-0 sm:pr-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t('Installment')}</p>
                  <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(sip.installmentAmount)}
                  </p>
                </div>
                <div className="py-2 sm:px-4 sm:py-0">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t('Frequency')}</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {formatEnumLabel(sip.frequency)}
                  </p>
                </div>
                <div className="py-2 sm:px-4 sm:py-0">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t('Schedule Window')}</p>
                  <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatDate(sip.startDate)} – {sip.endDate ? formatDate(sip.endDate) : t('Open-ended')}
                  </p>
                </div>
                <div className="py-2 sm:pl-4 sm:py-0">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t('Total SIP Contributions')}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {formatCurrency(sip.totalContributions)}
                  </p>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="border-b border-slate-200 pb-3 text-base font-semibold text-slate-900 dark:border-slate-800 dark:text-slate-100">
                  {t('Upcoming Instalment Dates')}
                </h2>

                {upcomingDates.length === 0 ? (
                  <p className="py-5 text-sm text-slate-500 dark:text-slate-400">
                    {sip.status === 'ACTIVE'
                      ? t('No further dates within plan window.')
                      : t('Plan is currently {status}. Resume to schedule upcoming dates.', { status: formatEnumLabel(sip.status) })}
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                    {upcomingDates.map((dateStr, idx) => (
                      <li
                        key={dateStr}
                        className="flex items-center justify-between py-2.5 text-sm tabular-nums"
                      >
                        <span className="text-slate-700 dark:text-slate-300">
                          #{idx + 1} · <strong>{formatDate(dateStr)}</strong>
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {formatCurrency(sip.installmentAmount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded-xl border border-slate-200 bg-white lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {t('SIP Transaction History')}
                  </h2>
                  <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {sip.sipTransactionCount} {t('installments ·')} {formatCurrency(sip.totalContributions)}
                  </p>
                </div>

                {transactions.length === 0 ? (
                  <div className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    {t('No SIP installments recorded for this holding yet.')}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-canvas text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                          <th className="px-6 py-3">{t('Date')}</th>
                          <th className="px-4 py-3 text-right">{t('Amount')}</th>
                          <th className="px-4 py-3 text-right">{t('Units')}</th>
                          <th className="px-6 py-3 text-right">{t('Price / Unit')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {transactions.map((tx) => (
                          <tr
                            key={tx.id}
                            className="hover:bg-canvas dark:hover:bg-slate-800/50"
                          >
                            <td className="px-6 py-3.5 text-xs tabular-nums text-slate-600 dark:text-slate-400">
                              {formatDate(tx.transactionDate)}
                            </td>
                            <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                              {formatCurrency(tx.amount)}
                            </td>
                            <td className="px-4 py-3.5 text-right text-xs tabular-nums text-slate-700 dark:text-slate-300">
                              {tx.units.toFixed(6)}
                            </td>
                            <td className="px-6 py-3.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
                              {formatCurrency(tx.pricePerUnit)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </div>

      <SipFormModal
        key={sip ? `edit-sip-detail-${sip.id}` : 'edit-sip-detail'}
        isOpen={editModalOpen}
        initialSip={sip}
        onClose={() => setEditModalOpen(false)}
        onSubmit={handleUpdateSip}
        submitting={savingEdit}
      />

      {sip && (
        <TransactionFormModal
          key={`tx-sip-${sip.id}-${txModalOpen}`}
          isOpen={txModalOpen}
          clients={[{ id: sip.clientId, name: sip.clientName }]}
          investments={[
            {
              id: sip.investmentId,
              clientId: sip.clientId,
              investmentName: sip.investmentName,
              totalUnits: 0,
            },
          ]}
          defaultClientId={sip.clientId}
          defaultInvestmentId={sip.investmentId}
          onClose={() => setTxModalOpen(false)}
          onSubmit={handleRecordInstallment}
          submitting={savingTx}
        />
      )}
    </AppLayout>
  );
}
