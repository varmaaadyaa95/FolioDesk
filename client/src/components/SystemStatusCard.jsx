import { useLanguage } from '../i18n/useLanguage';
export default function SystemStatusCard({
  health,
  loading,
  error,
  onRefresh,
}) {
  const { t } = useLanguage();
  const isHealthy = health?.status === 'ok';
  const dbConnected = health?.database?.status === 'connected';

  return (
    <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t('API & Database Connectivity')}
          </h2>
          {health?.timestamp && (
            <p className="mt-0.5 text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {t('Last verified:')} {new Date(health.timestamp).toLocaleString()}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex min-h-9 w-fit items-center justify-center rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {loading ? t('Checking...') : t('Re-check Status')}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mx-6 mt-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
        >
          <p className="font-semibold">{t('Backend health check failed')}</p>
          <p className="mt-0.5 text-rose-700 dark:text-rose-300">{t(error)}</p>
        </div>
      )}

      <div className="grid grid-cols-1 divide-y divide-slate-200 md:grid-cols-2 md:divide-x md:divide-y-0 dark:divide-slate-800">
        <div className="p-6">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t('Backend API')}
            </span>
            {loading ? (
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t('Checking...')}
              </span>
            ) : isHealthy ? (
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {t('Connected')}
              </span>
            ) : (
              <span className="text-xs font-semibold text-red-700 dark:text-rose-400">
                {t('Unavailable')}
              </span>
            )}
          </div>
          <dl className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex justify-between">
              <dt>{t('Endpoint')}</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100">GET /api/health</dd>
            </div>
            <div className="flex justify-between">
              <dt>{t('Environment')}</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100">
                {health?.environment || '—'}
              </dd>
            </div>
          </dl>
        </div>

        <div className="p-6">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t('PostgreSQL Database')}
            </span>
            {loading ? (
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t('Checking...')}
              </span>
            ) : dbConnected ? (
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {t('Connected')}
              </span>
            ) : (
              <span className="text-xs font-semibold text-red-700 dark:text-rose-400">
                {t('Disconnected')}
              </span>
            )}
          </div>
          <dl className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex justify-between">
              <dt>{t('ORM / Driver')}</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100">
                {health?.database?.orm || 'prisma'} / pg
              </dd>
            </div>
            <div className="flex justify-between">
              <dt>{t('Query Latency')}</dt>
              <dd className="font-medium tabular-nums text-slate-900 dark:text-slate-100">
                {typeof health?.database?.latencyMs === 'number'
                  ? `${health.database.latencyMs} ms`
                  : '—'}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
