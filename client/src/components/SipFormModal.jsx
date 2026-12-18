import { useLanguage } from '../i18n/useLanguage';
import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { toDateInputValue } from '../utils/formatters';

const TODAY_DATE = new Date().toISOString().slice(0, 10);

export default function SipFormModal({
  isOpen,
  clients = [],
  investments = [],
  initialSip = null,
  onClose,
  onSubmit,
  submitting = false,
}) {
  const { t } = useLanguage();
  const isEditMode = Boolean(initialSip);

  const [form, setForm] = useState({
    clientId: initialSip?.clientId ? String(initialSip.clientId) : '',
    investmentId: initialSip?.investmentId ? String(initialSip.investmentId) : '',
    installmentAmount: initialSip?.installmentAmount ? String(initialSip.installmentAmount) : '',
    frequency: initialSip?.frequency || 'MONTHLY',
    startDate: initialSip ? toDateInputValue(initialSip.startDate) : TODAY_DATE,
    endDate: initialSip?.endDate ? toDateInputValue(initialSip.endDate) : '',
    status: initialSip?.status || 'ACTIVE',
  });
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const clientInvestments = useMemo(() => {
    if (!form.clientId) return [];
    const targetId = Number(form.clientId);
    return investments.filter((inv) => inv.clientId === targetId);
  }, [form.clientId, investments]);

  if (!isOpen) return null;

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'clientId') {
        next.investmentId = '';
      }
      return next;
    });
    setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    setError('');
  }

  function validateForm() {
    const nextErrors = {};
    if (!isEditMode && !form.clientId) {
      nextErrors.clientId = 'Please select a client.';
    }
    if (!isEditMode && !form.investmentId) {
      nextErrors.investmentId = 'Please select an investment.';
    }

    const amt = Number(form.installmentAmount);
    if (!form.installmentAmount || !Number.isFinite(amt) || amt <= 0) {
      nextErrors.installmentAmount = 'Enter a valid positive SIP installment amount.';
    }
    if (!['MONTHLY', 'WEEKLY', 'QUARTERLY'].includes(form.frequency)) {
      nextErrors.frequency = 'Select Monthly, Weekly, or Quarterly.';
    }
    if (!form.startDate) {
      nextErrors.startDate = 'Start date is required.';
    }
    if (form.endDate && form.startDate && form.endDate < form.startDate) {
      nextErrors.endDate = 'End date must be on or after the start date.';
    }
    if (!['ACTIVE', 'PAUSED', 'COMPLETED'].includes(form.status)) {
      nextErrors.status = 'Select a valid status.';
    }

    return nextErrors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = validateForm();
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setError('');
    try {
      await onSubmit({
        ...(!isEditMode
          ? { clientId: Number(form.clientId), investmentId: Number(form.investmentId) }
          : {}),
        installmentAmount: form.installmentAmount.trim(),
        frequency: form.frequency,
        startDate: form.startDate,
        endDate: form.endDate ? form.endDate : null,
        status: form.status,
      });
    } catch (err) {
      setError(err.message);
      if (err.details) setFieldErrors(err.details);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs dark:bg-slate-950/75">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sip-modal-title"
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div>
            <h2
              id="sip-modal-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              {isEditMode ? t('Edit SIP Plan') : t('Create SIP Plan')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('Track systematic investment schedules (tracking & reminders only).')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close modal')}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5" noValidate>
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
              {t(error)}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="sip-client"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t('Client')}
              </label>
              {isEditMode ? (
                <input
                  id="sip-client"
                  type="text"
                  disabled
                  value={initialSip?.clientName || ''}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2.5 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400"
                />
              ) : (
                <select
                  id="sip-client"
                  name="clientId"
                  value={form.clientId}
                  onChange={handleChange}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="">{t('Select client...')}</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
              {fieldErrors.clientId && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {t(fieldErrors.clientId)}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="sip-investment"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t('Investment')}
              </label>
              {isEditMode ? (
                <input
                  id="sip-investment"
                  type="text"
                  disabled
                  value={initialSip?.investmentName || ''}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2.5 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400"
                />
              ) : (
                <select
                  id="sip-investment"
                  name="investmentId"
                  value={form.investmentId}
                  onChange={handleChange}
                  disabled={!form.clientId}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 disabled:bg-slate-100 disabled:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:disabled:bg-slate-900 dark:disabled:text-slate-600"
                >
                  <option value="">
                    {form.clientId ? t('Select investment...') : t('Select client first')}
                  </option>
                  {clientInvestments.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.investmentName}
                    </option>
                  ))}
                </select>
              )}
              {fieldErrors.investmentId && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {t(fieldErrors.investmentId)}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="sip-amount"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t('SIP Amount (₹)')}
              </label>
              <input
                id="sip-amount"
                name="installmentAmount"
                type="number"
                step="0.01"
                min="1"
                value={form.installmentAmount}
                onChange={handleChange}
                placeholder="15000.00"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm tabular-nums text-slate-900 outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {fieldErrors.installmentAmount && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {t(fieldErrors.installmentAmount)}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="sip-frequency"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t('Frequency')}
              </label>
              <select
                id="sip-frequency"
                name="frequency"
                value={form.frequency}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="MONTHLY">{t('Monthly')}</option>
                <option value="WEEKLY">{t('Weekly')}</option>
                <option value="QUARTERLY">{t('Quarterly')}</option>
              </select>
              {fieldErrors.frequency && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {t(fieldErrors.frequency)}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="sip-start"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t('Start Date')}
              </label>
              <input
                id="sip-start"
                name="startDate"
                type="date"
                value={form.startDate}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {fieldErrors.startDate && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {t(fieldErrors.startDate)}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="sip-end"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t('End Date')} <span className="text-xs font-normal text-slate-400">{t('(Optional)')}</span>
              </label>
              <input
                id="sip-end"
                name="endDate"
                type="date"
                min={form.startDate || undefined}
                value={form.endDate}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {fieldErrors.endDate && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {t(fieldErrors.endDate)}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="sip-status"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t('Status')}
              </label>
              <select
                id="sip-status"
                name="status"
                value={form.status}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="ACTIVE">{t('Active')}</option>
                <option value="PAUSED">{t('Paused')}</option>
                <option value="COMPLETED">{t('Completed')}</option>
              </select>
              {fieldErrors.status && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {t(fieldErrors.status)}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {t('Cancel')}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-action px-5 py-2 text-sm font-semibold text-on-action transition hover:bg-action/85 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? t('Saving...') : isEditMode ? t('Save Changes') : t('Create SIP Plan')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
