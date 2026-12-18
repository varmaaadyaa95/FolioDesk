import { useLanguage } from '../i18n/useLanguage';
import { useState } from 'react';
import { X } from 'lucide-react';
import { usePreferences } from '../context/usePreferences';

const SUGGESTED_ASSET_TYPES = [
  'Flexi Cap Mutual Fund',
  'Large Cap Mutual Fund',
  'Mid Cap Mutual Fund',
  'Index Mutual Fund',
  'Equity ETF',
  'Direct Equity',
  'Corporate Bond Fund',
  'Short Duration Debt Fund',
  'Liquid Fund',
  'Gilt Fund',
];

export default function InvestmentFormModal({
  isOpen,
  clients = [],
  initialInvestment = null,
  onClose,
  onSubmit,
  submitting = false,
}) {
  const { t } = useLanguage();
  const { formatCurrency } = usePreferences();
  const isEditMode = Boolean(initialInvestment);

  const [form, setForm] = useState({
    clientId: initialInvestment?.clientId ? String(initialInvestment.clientId) : '',
    investmentName: initialInvestment?.investmentName || '',
    category: initialInvestment?.category || 'EQUITY',
    assetType: initialInvestment?.assetType || '',
    folioNumber: initialInvestment?.folioNumber || '',
    planType: initialInvestment?.planType || 'DIRECT',
    trailCommissionRate:
      initialInvestment?.planType === 'REGULAR' &&
      initialInvestment?.trailCommissionRate !== undefined
        ? String(initialInvestment.trailCommissionRate)
        : '',
  });
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  if (!isOpen) return null;

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    setError('');
  }

  function handlePlanTypeChange(nextPlanType) {
    setForm((prev) => ({
      ...prev,
      planType: nextPlanType,
      trailCommissionRate: nextPlanType === 'DIRECT' ? '' : prev.trailCommissionRate,
    }));
    setFieldErrors((prev) => ({ ...prev, planType: '', trailCommissionRate: '' }));
    setError('');
  }

  function validateForm() {
    const nextErrors = {};
    if (!isEditMode && !form.clientId) {
      nextErrors.clientId = 'Please select a client.';
    }
    if (form.investmentName.trim().length < 2) {
      nextErrors.investmentName = 'Investment name must be at least 2 characters.';
    }
    if (form.category !== 'EQUITY' && form.category !== 'DEBT') {
      nextErrors.category = 'Select Equity or Debt.';
    }
    if (form.assetType.trim().length < 2) {
      nextErrors.assetType = 'Investment type must be at least 2 characters.';
    }
    if (form.planType === 'REGULAR' && form.trailCommissionRate.trim() !== '') {
      const rate = Number(form.trailCommissionRate);
      if (!Number.isFinite(rate) || rate < 0 || rate > 10) {
        nextErrors.trailCommissionRate = 'Enter a rate between 0% and 10% p.a.';
      }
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
      const parsedRate =
        form.planType === 'REGULAR' && form.trailCommissionRate.trim() !== ''
          ? Number(form.trailCommissionRate)
          : 0;
      const payload = {
        ...(!isEditMode ? { clientId: Number(form.clientId) } : {}),
        investmentName: form.investmentName.trim(),
        category: form.category,
        assetType: form.assetType.trim(),
        folioNumber: form.folioNumber.trim() || null,
        planType: form.planType,
        trailCommissionRate: form.planType === 'DIRECT' ? 0 : parsedRate,
      };
      await onSubmit(payload);
    } catch (err) {
      setError(err.message);
      if (err.details) setFieldErrors(err.details);
    }
  }

  const parsedRate = Number(form.trailCommissionRate);
  const validRate =
    form.planType === 'REGULAR' && Number.isFinite(parsedRate) && parsedRate > 0 ? parsedRate : 0;
  const baseValue = Number(initialInvestment?.currentValue || 0);
  const previewBase = baseValue > 0 ? baseValue : 100000;
  const previewAnnual = (previewBase * validRate) / 100;
  const previewMonthly = previewAnnual / 12;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs dark:bg-slate-950/75">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="investment-modal-title"
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div>
            <h2
              id="investment-modal-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              {isEditMode ? t('Edit Investment Information') : t('Add Investment')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEditMode
                ? t('Update holding metadata without altering historical transactions.')
                : t('Create a new Equity or Debt investment holding for a client.')}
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

          <div>
            <label
              htmlFor="inv-client"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              {t('Client')}
            </label>
            {isEditMode ? (
              <input
                id="inv-client"
                type="text"
                disabled
                value={initialInvestment?.clientName || ''}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400"
              />
            ) : (
              <select
                id="inv-client"
                name="clientId"
                value={form.clientId}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="">{t('Select a client...')}</option>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name} ({client.email})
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
              htmlFor="inv-name"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              {t('Investment Name')}
            </label>
            <input
              id="inv-name"
              name="investmentName"
              type="text"
              value={form.investmentName}
              onChange={handleChange}
              placeholder={t('e.g. Axis Bluechip Fund - Direct Growth')}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {fieldErrors.investmentName && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {t(fieldErrors.investmentName)}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="inv-category"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t('Asset Category')}
              </label>
              <select
                id="inv-category"
                name="category"
                value={form.category}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="EQUITY">{t('Equity')}</option>
                <option value="DEBT">{t('Debt')}</option>
              </select>
              {fieldErrors.category && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {t(fieldErrors.category)}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="inv-type"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t('Investment Type')}
              </label>
              <input
                id="inv-type"
                name="assetType"
                type="text"
                list="asset-type-suggestions"
                value={form.assetType}
                onChange={handleChange}
                placeholder={t('e.g. Large Cap Mutual Fund')}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <datalist id="asset-type-suggestions">
                {SUGGESTED_ASSET_TYPES.map((type) => (
                  <option key={type} value={type} />
                ))}
              </datalist>
              {fieldErrors.assetType && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {t(fieldErrors.assetType)}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="inv-folio"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              {t('Folio Number')} <span className="text-xs font-normal text-slate-400">{t('(Optional)')}</span>
            </label>
            <input
              id="inv-folio"
              name="folioNumber"
              type="text"
              value={form.folioNumber}
              onChange={handleChange}
              placeholder={t('e.g. AXIS-409281')}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {fieldErrors.folioNumber && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {t(fieldErrors.folioNumber)}
              </p>
            )}
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-canvas p-4 dark:border-slate-800 dark:bg-slate-950">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{t('Plan Type')}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t('Trail commission applies only to Regular Plan holdings.')}
                </p>
              </div>

              <div
                role="radiogroup"
                aria-label={t('Plan Type')}
                className="inline-flex w-fit rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900"
              >
                {[
                  { value: 'DIRECT', label: t('Direct Plan') },
                  { value: 'REGULAR', label: t('Regular Plan') },
                ].map((opt) => {
                  const selected = form.planType === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => handlePlanTypeChange(opt.value)}
                      className={`rounded-md px-3 py-1 text-xs transition ${
                        selected
                          ? 'bg-accent-soft font-semibold text-accent'
                          : 'font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      {t(opt.label)}
                    </button>
                  );
                })}
              </div>
            </div>

            {form.planType === 'REGULAR' && (
              <div>
                <label
                  htmlFor="inv-trail-rate"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {t('Trail Commission (% p.a.)')}
                </label>
                <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                  <input
                    id="inv-trail-rate"
                    name="trailCommissionRate"
                    type="number"
                    step="0.01"
                    min="0"
                    max="10"
                    value={form.trailCommissionRate}
                    onChange={handleChange}
                    placeholder="0.75"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 sm:w-32 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {validRate > 0 ? (
                      baseValue > 0 ? (
                        <>
                          {t('Est. on current value (')}{formatCurrency(baseValue)}):{' '}
                          <strong className="font-semibold text-emerald-700 dark:text-emerald-400">
                            {formatCurrency(previewAnnual)}{t('/yr')}
                          </strong>{' '}
                          ({formatCurrency(previewMonthly)}{t('/mo')})
                        </>
                      ) : (
                        <>
                          {t('Est. at')} {formatCurrency(100000)} {t('AUM:')}{' '}
                          <strong className="font-semibold text-emerald-700 dark:text-emerald-400">
                            {formatCurrency(previewAnnual)}{t('/yr')}
                          </strong>{' '}
                          ({formatCurrency(previewMonthly)}{t('/mo')})
                        </>
                      )
                    ) : (
                      t('Typical range 0.50–1.00% p.a.')
                    )}
                  </p>
                </div>
                {fieldErrors.trailCommissionRate && (
                  <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                    {t(fieldErrors.trailCommissionRate)}
                  </p>
                )}
              </div>
            )}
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
              {submitting
                ? t('Saving...')
                : isEditMode
                  ? t('Save Changes')
                  : t('Save Investment')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
