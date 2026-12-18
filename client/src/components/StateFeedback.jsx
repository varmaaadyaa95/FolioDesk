import { useLanguage } from '../i18n/useLanguage';
export function LoadingState({ message = 'Loading...' }) {
  const { t } = useLanguage();
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
    >
      <div
        aria-hidden="true"
        className="mr-3 h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-accent dark:border-slate-700"
      />
      {t(message)}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  retryLabel = 'Try again',
}) {
  const { t } = useLanguage();
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-900 sm:flex-row sm:items-center sm:justify-between dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
    >
      <div>
        <p className="font-semibold text-rose-800 dark:text-rose-300">{t(title)}</p>
        {message && <p className="mt-0.5 text-rose-700 dark:text-rose-300/90">{t(message)}</p>}
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg border border-rose-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-800 transition hover:bg-rose-100 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-950"
        >
          {t(retryLabel)}
        </button>
      )}
    </div>
  );
}

export function DashboardSkeleton() {
  const { t } = useLanguage();
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t('Loading dashboard overview')}
      className="space-y-6"
    >
      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="p-5">
            <div className="h-3 w-20 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
            <div className="mt-3 h-7 w-32 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-7 dark:border-slate-800 dark:bg-slate-900" />
        <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-5 dark:border-slate-800 dark:bg-slate-900" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-60 animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-5 dark:border-slate-800 dark:bg-slate-900" />
        <div className="h-60 animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-7 dark:border-slate-800 dark:bg-slate-900" />
      </div>
    </div>
  );
}
