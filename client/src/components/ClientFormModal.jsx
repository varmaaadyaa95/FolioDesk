import { useLanguage } from '../i18n/useLanguage';
import { useState } from 'react';
import { X } from 'lucide-react';
import { toDateInputValue } from '../utils/formatters';

const TODAY_DATE = new Date().toISOString().slice(0, 10);

export default function ClientFormModal({
  isOpen,
  initialClient = null,
  onClose,
  onSubmit,
  submitting = false,
}) {
  const { t } = useLanguage();
  const isEditMode = Boolean(initialClient);

  const [form, setForm] = useState({
    name: initialClient?.name || '',
    email: initialClient?.email || '',
    phone: initialClient?.phone || '',
    dateOfBirth: toDateInputValue(initialClient?.dateOfBirth),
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

  function validateForm() {
    const nextErrors = {};
    if (form.name.trim().length < 2) {
      nextErrors.name = 'Full name must be at least 2 characters.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!/^[+\d\s()-]{7,20}$/.test(form.phone.trim())) {
      nextErrors.phone = 'Please enter a valid phone number (7–20 characters).';
    }
    if (!form.dateOfBirth) {
      nextErrors.dateOfBirth = 'Date of birth is required.';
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
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        dateOfBirth: form.dateOfBirth,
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
        aria-labelledby="client-modal-title"
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div>
            <h2
              id="client-modal-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              {isEditMode ? t('Edit Client') : t('Add New Client')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEditMode
                ? t('Update client profile details.')
                : t('Register a new client under your advisory portfolio.')}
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
              htmlFor="client-name"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              {t('Full Name')}
            </label>
            <input
              id="client-name"
              name="name"
              type="text"
              value={form.name}
              onChange={handleChange}
              placeholder="Rohan Verma"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{t(fieldErrors.name)}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="client-email"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              {t('Email Address')}
            </label>
            <input
              id="client-email"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              placeholder="client@example.com"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {fieldErrors.email && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{t(fieldErrors.email)}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="client-phone"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t('Phone Number')}
              </label>
              <input
                id="client-phone"
                name="phone"
                type="tel"
                value={form.phone}
                onChange={handleChange}
                placeholder="+91-9820112233"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {fieldErrors.phone && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {t(fieldErrors.phone)}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="client-dob"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                {t('Date of Birth')}
              </label>
              <input
                id="client-dob"
                name="dateOfBirth"
                type="date"
                max={TODAY_DATE}
                value={form.dateOfBirth}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {fieldErrors.dateOfBirth && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {t(fieldErrors.dateOfBirth)}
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
              {submitting
                ? isEditMode
                  ? t('Saving...')
                  : t('Adding...')
                : isEditMode
                  ? t('Save Changes')
                  : t('Add Client')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
