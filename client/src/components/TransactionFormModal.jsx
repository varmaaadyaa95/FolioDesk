import { useLanguage } from '../i18n/useLanguage';
import { useMemo, useState } from 'react';
import { X } from 'lucide-react';

const TODAY_DATE = new Date().toISOString().slice(0, 10);

export default function TransactionFormModal({
  isOpen,
  clients = [],
  investments = [],
  defaultClientId = '',
  defaultInvestmentId = '',
  onClose,
  onSubmit,
  submitting = false,
}) {
  const { t } = useLanguage();
  const [form, setForm] = useState({
    clientId: defaultClientId ? String(defaultClientId) : '',
    investmentId: defaultInvestmentId ? String(defaultInvestmentId) : '',
    transactionType: 'PURCHASE',
    transactionDate: TODAY_DATE,
    amount: '',
    pricePerUnit: '',
    units: '',
  });
  const [unitsManuallyEdited, setUnitsManuallyEdited] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const clientInvestments = useMemo(() => {
    if (!form.clientId) return [];
    const targetClientId = Number(form.clientId);
    return investments.filter((inv) => inv.clientId === targetClientId);
  }, [form.clientId, investments]);

  const selectedInvestment = useMemo(() => {
    if (!form.investmentId) return null;
    const targetId = Number(form.investmentId);
    return investments.find((inv) => inv.id === targetId) || null;
  }, [form.investmentId, investments]);

  if (!isOpen) return null;

  function maybeAutoComputeUnits(nextAmount, nextPrice, prevUnits) {
    if (unitsManuallyEdited) return prevUnits;
    const amt = Number(nextAmount);
    const price = Number(nextPrice);
    if (Number.isFinite(amt) && amt > 0 && Number.isFinite(price) && price > 0) {
      return (amt / price).toFixed(6);
    }
    return prevUnits;
  }

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'clientId') {
        next.investmentId = '';
      }
      if (name === 'amount') {
        next.units = maybeAutoComputeUnits(value, prev.pricePerUnit, prev.units);
      }
      if (name === 'pricePerUnit') {
        next.units = maybeAutoComputeUnits(prev.amount, value, prev.units);
      }
      return next;
    });

    if (name === 'units') {
      setUnitsManuallyEdited(value.trim() !== '');
    }

    setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    setError('');
  }

  function validateForm() {
    const nextErrors = {};
    if (!form.clientId) {
      nextErrors.clientId = 'Please select a client.';
    }
    if (!form.investmentId) {
      nextErrors.investmentId = 'Please select an investment.';
    }
    if (!['PURCHASE', 'SIP', 'REDEMPTION'].includes(form.transactionType)) {
      nextErrors.transactionType = 'Select a valid transaction type.';
    }
    if (!form.transactionDate) {
      nextErrors.transactionDate = 'Transaction date is required.';
    }

    const amt = Number(form.amount);
    if (!form.amount || !Number.isFinite(amt) || amt <= 0) {
      nextErrors.amount = 'Enter a valid positive amount.';
    }

    const price = Number(form.pricePerUnit);
    if (!form.pricePerUnit || !Number.isFinite(price) || price <= 0) {
      nextErrors.pricePerUnit = 'Enter a valid positive price per unit.';
    }

    const units = Number(form.units);
    if (!form.units || !Number.isFinite(units) || units <= 0) {
      nextErrors.units = 'Enter a valid positive unit quantity.';
    } else if (
      form.transactionType === 'REDEMPTION' &&
      selectedInvestment &&
      units > selectedInvestment.totalUnits + 1e-6
    ) {
      nextErrors.units = t('Cannot redeem more than {units} available units.', { units: selectedInvestment.totalUnits.toFixed(4) });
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
        clientId: Number(form.clientId),
        investmentId: Number(form.investmentId),
        transactionType: form.transactionType,
        transactionDate: form.transactionDate,
        amount: form.amount.trim(),
        units: form.units.trim(),
        pricePerUnit: form.pricePerUnit.trim(),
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
        aria-labelledby="transaction-modal-title"
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div>
            <h2
              id="transaction-modal-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              {t('Record Transaction')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('Append a Purchase, SIP installment, or Redemption to the ledger.')}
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
                htmlFor="tx-client"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t('Client')}
              </label>
              <select
                id="tx-client"
                name="clientId"
                value={form.clientId}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="">{t('Select client...')}</option>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name}
                  </option>
                ))}
              </select>
              {fieldErrors.clientId && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {t(fieldErrors.clientId)}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="tx-investment"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t('Investment')}
              </label>
              <select
                id="tx-investment"
                name="investmentId"
                value={form.investmentId}
                onChange={handleChange}
                disabled={!form.clientId}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15 disabled:bg-slate-100 disabled:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:disabled:bg-slate-900 dark:disabled:text-slate-600"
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
              {fieldErrors.investmentId && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {t(fieldErrors.investmentId)}
                </p>
              )}
            </div>
          </div>

          {selectedInvestment && (
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
              <span>
                {t('Holding:')}{' '}
                <strong className="text-slate-900 dark:text-slate-100">
                  {selectedInvestment.investmentName}
                </strong>
              </span>
              <span>
                {t('Available Units:')}{' '}
                <strong className="font-mono text-slate-900 dark:text-slate-100">
                  {selectedInvestment.totalUnits.toFixed(4)}
                </strong>
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="tx-type"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t('Transaction Type')}
              </label>
              <select
                id="tx-type"
                name="transactionType"
                value={form.transactionType}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="PURCHASE">{t('Purchase')}</option>
                <option value="SIP">{t('SIP Installment')}</option>
                <option value="REDEMPTION">{t('Redemption')}</option>
              </select>
              {fieldErrors.transactionType && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {t(fieldErrors.transactionType)}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="tx-date"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t('Transaction Date')}
              </label>
              <input
                id="tx-date"
                name="transactionDate"
                type="date"
                max={TODAY_DATE}
                value={form.transactionDate}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {fieldErrors.transactionDate && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {t(fieldErrors.transactionDate)}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="tx-amount"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t('Amount (₹)')}
              </label>
              <input
                id="tx-amount"
                name="amount"
                type="number"
                step="0.01"
                min="0.01"
                value={form.amount}
                onChange={handleChange}
                placeholder="15000.00"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm tabular-nums text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {fieldErrors.amount && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {t(fieldErrors.amount)}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="tx-price"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t('Price / Unit (₹)')}
              </label>
              <input
                id="tx-price"
                name="pricePerUnit"
                type="number"
                step="0.0001"
                min="0.0001"
                value={form.pricePerUnit}
                onChange={handleChange}
                placeholder="83.6400"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm tabular-nums text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {fieldErrors.pricePerUnit && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {t(fieldErrors.pricePerUnit)}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="tx-units"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t('Units')}
              </label>
              <input
                id="tx-units"
                name="units"
                type="number"
                step="0.000001"
                min="0.000001"
                value={form.units}
                onChange={handleChange}
                placeholder="179.340029"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono text-sm text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {fieldErrors.units && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {t(fieldErrors.units)}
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
              {submitting ? t('Recording...') : t('Record Transaction')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
