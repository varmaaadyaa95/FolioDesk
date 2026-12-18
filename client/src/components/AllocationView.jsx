import { useLanguage } from '../i18n/useLanguage';
import { Link } from 'react-router-dom';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { usePreferences } from '../context/usePreferences';

const CATEGORY_COLORS = {
  EQUITY: 'var(--equity)',
  DEBT: 'var(--debt)',
};

function DonutTooltip({ active, payload, formatCurrency }) {
  const { t } = useLanguage();
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{t(item.label)}</p>
      <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
        {formatCurrency(item.value)}
      </p>
      <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
        {item.percentage.toFixed(2)}{t('% of portfolio')}
      </p>
    </div>
  );
}

export default function AllocationView({ data, showClientColumn = true }) {
  const { t, pluralize, formatEnumLabel } = useLanguage();
  const { formatCurrency } = usePreferences();
  if (!data) return null;

  const {
    valuationComplete,
    missingPriceHoldings = [],
    totalEquityValue,
    totalDebtValue,
    totalPortfolioValue,
    equityPercentage,
    debtPercentage,
    byCategory = [],
    byAssetType = [],
    holdings = [],
  } = data;

  const hasNonZeroPortfolio = valuationComplete && Number(totalPortfolioValue) > 0;

  return (
    <div className="space-y-6">
      {!valuationComplete && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <p className="font-semibold">{t('Asset valuation incomplete due to missing prices')}</p>
          <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
            {t('Latest asset prices are missing for:')}{' '}
            {missingPriceHoldings.map((h) => h.investmentName).join(', ')}.
          </p>
        </div>
      )}

      {/* Unified Summary Strip */}
      <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="metric-grid grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x dark:divide-slate-800">
          <div className="p-5 sm:border-b sm:border-r sm:border-slate-200 xl:border-b-0 dark:sm:border-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t('Total Portfolio Value')}
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {valuationComplete ? formatCurrency(totalPortfolioValue) : '—'}
            </p>
            <p className="mt-1 text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {pluralize(holdings.length, 'holding')} {t('evaluated')}
            </p>
          </div>

          <div className="p-5 sm:border-b sm:border-slate-200 xl:border-b-0 dark:sm:border-slate-800">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>{t('Total Equity')}</span>
              <span className="font-semibold tabular-nums text-accent">
                {valuationComplete ? `${equityPercentage.toFixed(2)}%` : '—'}
              </span>
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-accent">
              {valuationComplete ? formatCurrency(totalEquityValue) : '—'}
            </p>
          </div>

          <div className="p-5 sm:border-r sm:border-slate-200 dark:sm:border-slate-800">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>{t('Total Debt')}</span>
              <span className="font-semibold tabular-nums text-slate-600 dark:text-slate-400">
                {valuationComplete ? `${debtPercentage.toFixed(2)}%` : '—'}
              </span>
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {valuationComplete ? formatCurrency(totalDebtValue) : '—'}
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t('Equity / Debt Split')}
            </p>
            <p className="mt-1.5 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {valuationComplete
                ? `${equityPercentage.toFixed(1)}% / ${debtPercentage.toFixed(1)}%`
                : '—'}
            </p>
            <div className="mt-3 flex h-2 w-full overflow-hidden rounded-xs bg-slate-100 dark:bg-slate-800">
              {hasNonZeroPortfolio && (
                <>
                  <div
                    className="bg-equity"
                    style={{ width: `${equityPercentage}%` }}
                    title={`Equity: ${equityPercentage.toFixed(2)}%`}
                  />
                  <div
                    className="bg-debt"
                    style={{ width: `${debtPercentage}%` }}
                    title={`Debt: ${debtPercentage.toFixed(2)}%`}
                  />
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Donut Chart + Asset Type Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-100">
            {t('Equity vs Debt Allocation')}
          </h2>

          {!hasNonZeroPortfolio ? (
            <div className="flex h-52 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              {valuationComplete
                ? t('Portfolio value is {amount}. Add investments and transactions to view allocation.', { amount: formatCurrency(0) })
                : t('Chart unavailable while asset prices are missing.')}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-6 sm:flex-row">
              <div className="h-56 w-full sm:w-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={byCategory}
                      dataKey="value"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={54}
                      outerRadius={84}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {byCategory.map((entry) => (
                        <Cell
                          key={entry.category}
                          fill={CATEGORY_COLORS[entry.category] || '#64748b'}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<DonutTooltip formatCurrency={formatCurrency} />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <ul className="w-full flex-1 divide-y divide-slate-200 dark:divide-slate-800">
                {byCategory.map((item) => (
                  <li
                    key={item.category}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-xs"
                        style={{
                          backgroundColor: CATEGORY_COLORS[item.category] || '#64748b',
                        }}
                      />
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {t(item.label)}
                        </p>
                        <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {item.percentage.toFixed(2)}{t('% allocation')}
                        </p>
                      </div>
                    </div>
                    <p className="text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatCurrency(item.value)}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-100">
            {t('Allocation by Investment Type')}
          </h2>

          {!valuationComplete || byAssetType.length === 0 ? (
            <div className="flex h-52 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              {t('No asset type breakdown available.')}
            </div>
          ) : (
            <div className="space-y-4">
              {byAssetType.map((item) => (
                <div key={item.assetType} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className={`h-2.5 w-2.5 rounded-xs ${
                          item.category === 'EQUITY' ? 'bg-equity' : 'bg-debt'
                        }`}
                      />
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {t(item.assetType)}
                      </span>
                      <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        ({item.holdingCount})
                      </span>
                    </div>
                    <div className="text-right tabular-nums">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {formatCurrency(item.value)}
                      </span>
                      <span className="ml-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                        {item.percentage.toFixed(2)}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-xs bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full ${
                        item.category === 'EQUITY' ? 'bg-equity' : 'bg-debt'
                      }`}
                      style={{ width: `${Math.min(100, item.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Individual Asset Contribution Table */}
      <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t('Individual Holding Contributions')}
          </h2>
        </div>

        {!valuationComplete || holdings.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            {valuationComplete
              ? t('No holdings found for this selection.')
              : t('Asset contribution table unavailable while prices are missing.')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-canvas text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                  <th className="px-6 py-3">{t('Investment')}</th>
                  {showClientColumn && <th className="px-4 py-3">{t('Client')}</th>}
                  <th className="px-4 py-3">{t('Category')}</th>
                  <th className="px-4 py-3 text-right">{t('Units')}</th>
                  <th className="px-4 py-3 text-right">{t('Latest Price')}</th>
                  <th className="px-4 py-3 text-right">{t('Current Value')}</th>
                  <th className="px-6 py-3 text-right">{t('Allocation %')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {holdings.map((holding) => (
                  <tr
                    key={holding.id}
                    className="hover:bg-canvas dark:hover:bg-slate-800/50"
                  >
                    <td className="px-6 py-3.5">
                      <Link
                        to={`/investments/${holding.id}`}
                        className="font-semibold text-slate-900 hover:text-accent dark:text-slate-100"
                      >
                        {holding.investmentName}
                      </Link>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {t(holding.assetType)}
                      </p>
                    </td>
                    {showClientColumn && (
                      <td className="px-4 py-3.5">
                        {holding.clientId ? (
                          <Link
                            to={`/clients/${holding.clientId}/allocation`}
                            className="font-medium text-slate-700 hover:text-accent dark:text-slate-300"
                          >
                            {holding.clientName}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                    )}
                    <td className="px-4 py-3.5">
                      <span
                        className={`text-xs font-semibold ${
                          holding.category === 'EQUITY'
                            ? 'text-accent'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {formatEnumLabel(holding.category)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs tabular-nums text-slate-700 dark:text-slate-300">
                      {holding.netUnits.toFixed(4)}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
                      {holding.latestPrice !== null ? formatCurrency(holding.latestPrice) : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatCurrency(holding.currentValue)}
                    </td>
                    <td className="px-6 py-3.5 text-right font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {holding.allocationPercentage.toFixed(2)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
