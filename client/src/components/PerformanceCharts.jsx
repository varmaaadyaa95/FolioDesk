import { useLanguage } from '../i18n/useLanguage';
import { wrapChartLabel } from '../utils/wrapChartLabel';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePreferences } from '../context/usePreferences';

function formatShortFundAlias(name = '') {
  return String(name)
    .replace(/\s*[-–—]\s*(Direct|Regular)\s*(Plan)?\s*([-–—]\s*)?(Growth|IDCW|Dividend)?$/i, '')
    .replace(/\s+(Fund|Plan)$/i, '')
    .trim();
}

function WrappedXAxisTick({ x, y, payload, fill = 'var(--debt)' }) {
  const fullLabel = String(payload?.value || '');
  const alias = formatShortFundAlias(fullLabel);
  const lines = wrapChartLabel(alias, 12);

  return (
    <g transform={`translate(${x},${y})`}>
      <title>{fullLabel}</title>
      <text
        x={0}
        y={0}
        dy={12}
        textAnchor="middle"
        fill={fill}
        fontSize={11}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {lines.map((line, idx) => (
          <tspan key={`${fullLabel}-${idx}`} x={0} dy={idx === 0 ? 12 : 13}>
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
}

function SnapshotTooltip({ active, payload, label, formatCurrency }) {
  const { t, formatDate, pluralize } = useLanguage();
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <p className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
        {formatDate(label)}
      </p>
      <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
        {formatCurrency(item.portfolioValue)}
      </p>
      <p className="text-[11px] tabular-nums text-accent">
        {t('Actual snapshot ({clients})', { clients: pluralize(item.snapshotClientsCount, 'client') })}
      </p>
    </div>
  );
}

function ContributionsTooltip({ active, payload, label, formatCurrency }) {
  const { t, formatDate } = useLanguage();
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <p className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
        {formatDate(label)}
      </p>
      <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
        {t('Cumulative Net:')} {formatCurrency(item.cumulativeNetInvested)}
      </p>
      {item.contributions > 0 && (
        <p className="text-xs tabular-nums text-emerald-700 dark:text-emerald-400">
          {t('+ Inflow:')} {formatCurrency(item.contributions)}
        </p>
      )}
      {item.redemptions > 0 && (
        <p className="text-xs tabular-nums text-red-700 dark:text-rose-400">
          {t('- Redemption:')} {formatCurrency(item.redemptions)}
        </p>
      )}
    </div>
  );
}

function CurrencyComparisonTooltip({ active, payload, label, formatCurrency }) {
  const { t } = useLanguage();
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{label}</p>
      <div className="mt-1 space-y-0.5">
        {payload.map((entry) => (
          <p key={entry.name} className="text-xs tabular-nums text-slate-700 dark:text-slate-300">
            <span className="font-medium">{entry.name}: </span>
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {entry.value !== null && entry.value !== undefined
                ? formatCurrency(entry.value)
                : t('N/A')}
            </span>
          </p>
        ))}
      </div>
    </div>
  );
}

export function PortfolioValueHistoryChart({ data }) {
  const { t, formatDate } = useLanguage();
  const { formatCurrency, formatCompactCurrency } = usePreferences();
  const gridStroke = 'var(--grid)';
  const axisStroke = 'var(--grid)';
  const tickFill = 'var(--axis)';
  const dotStroke = 'var(--paper)';

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-100">
        {t('Portfolio Value Over Time')}
      </h2>

      {data.length === 0 ? (
        <div className="flex h-64 items-center justify-center px-4 text-center text-sm text-slate-500 dark:text-slate-400">
          {t('No historical portfolio snapshots recorded in this timeframe.')}
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 16, left: 4, bottom: 4 }}>
              <CartesianGrid stroke={gridStroke} vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(val) => formatDate(val)}
                tick={{ fontSize: 12, fill: tickFill, style: { fontVariantNumeric: 'tabular-nums' } }}
                axisLine={{ stroke: axisStroke }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={formatCompactCurrency}
                tick={{ fontSize: 12, fill: tickFill, style: { fontVariantNumeric: 'tabular-nums' } }}
                axisLine={false}
                tickLine={false}
                width={68}
              />
              <Tooltip content={<SnapshotTooltip formatCurrency={formatCurrency} />} />
              <Line
                type="monotone"
                dataKey="portfolioValue"
                name={t('Portfolio Value')}
                stroke="var(--equity)"
                strokeWidth={2.25}
                dot={{ r: 3.5, fill: 'var(--equity)', strokeWidth: 2, stroke: dotStroke }}
                activeDot={{ r: 5.5, fill: 'var(--equity)' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export function ContributionsOverTimeChart({ data }) {
  const { t, formatDate } = useLanguage();
  const { formatCurrency, formatCompactCurrency } = usePreferences();
  const gridStroke = 'var(--grid)';
  const axisStroke = 'var(--grid)';
  const tickFill = 'var(--axis)';
  const areaFill = 'var(--accent-soft)';

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-100">
        {t('Investment Contributions Over Time')}
      </h2>

      {data.length === 0 ? (
        <div className="flex h-64 items-center justify-center px-4 text-center text-sm text-slate-500 dark:text-slate-400">
          {t('No investment transactions recorded in this timeframe.')}
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 16, left: 4, bottom: 4 }}>
              <CartesianGrid stroke={gridStroke} vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(val) => formatDate(val)}
                tick={{ fontSize: 12, fill: tickFill, style: { fontVariantNumeric: 'tabular-nums' } }}
                axisLine={{ stroke: axisStroke }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={formatCompactCurrency}
                tick={{ fontSize: 12, fill: tickFill, style: { fontVariantNumeric: 'tabular-nums' } }}
                axisLine={false}
                tickLine={false}
                width={68}
              />
              <Tooltip content={<ContributionsTooltip formatCurrency={formatCurrency} />} />
              <Area
                type="monotone"
                dataKey="cumulativeNetInvested"
                name={t('Cumulative Net Invested')}
                stroke="var(--equity)"
                fill={areaFill}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export function MonthlyInvestmentHistoryChart({ data }) {
  const { t, formatMonth } = useLanguage();
  const { formatCurrency, formatCompactCurrency } = usePreferences();
  const gridStroke = 'var(--grid)';
  const axisStroke = 'var(--grid)';
  const tickFill = 'var(--axis)';

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-100">
        {t('Monthly Investment History')}
      </h2>

      {data.length === 0 ? (
        <div className="flex h-64 items-center justify-center px-4 text-center text-sm text-slate-500 dark:text-slate-400">
          {t('No monthly transaction activity in this timeframe.')}
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 16, left: 4, bottom: 4 }}>
              <CartesianGrid stroke={gridStroke} vertical={false} />
              <XAxis
                dataKey={formatMonth}
                tick={{ fontSize: 12, fill: tickFill, style: { fontVariantNumeric: 'tabular-nums' } }}
                axisLine={{ stroke: axisStroke }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={formatCompactCurrency}
                tick={{ fontSize: 12, fill: tickFill, style: { fontVariantNumeric: 'tabular-nums' } }}
                axisLine={false}
                tickLine={false}
                width={68}
              />
              <Tooltip content={<CurrencyComparisonTooltip formatCurrency={formatCurrency} />} />
              <Legend wrapperStyle={{ fontSize: '12px', color: tickFill }} />
              <Bar dataKey="purchases" name={t('Purchases')} fill="var(--debt)" radius={[3, 3, 0, 0]} />
              <Bar dataKey="sips" name={t('SIPs')} fill="var(--equity)" radius={[3, 3, 0, 0]} />
              <Bar dataKey="redemptions" name={t('Redemptions')} fill="#a63860" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export function ValueVsInvestedChart({ data }) {
  const { t } = useLanguage();
  const { formatCurrency, formatCompactCurrency } = usePreferences();
  const gridStroke = 'var(--grid)';
  const axisStroke = 'var(--grid)';
  const tickFill = 'var(--axis)';

  return (
    <section className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-100">
        {t('Current Value vs Net Invested Amount')}
      </h2>

      {data.length === 0 ? (
        <div className="flex h-64 items-center justify-center px-4 text-center text-sm text-slate-500 dark:text-slate-400">
          {t('No active holdings to compare.')}
        </div>
      ) : (
        <div className="h-72 w-full overflow-x-auto" role="region" aria-label={t('Holding comparison')} tabIndex={0}>
          <ResponsiveContainer width="100%" minWidth={data.length * 86 + 88} height="100%">
            <BarChart data={data} margin={{ top: 8, right: 16, left: 4, bottom: 12 }}>
              <CartesianGrid stroke={gridStroke} vertical={false} />
              <XAxis
                dataKey="investmentName"
                height={50}
                interval={0}
                tick={<WrappedXAxisTick fill={tickFill} />}
                axisLine={{ stroke: axisStroke }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={formatCompactCurrency}
                tick={{ fontSize: 12, fill: tickFill, style: { fontVariantNumeric: 'tabular-nums' } }}
                axisLine={false}
                tickLine={false}
                width={68}
              />
              <Tooltip content={<CurrencyComparisonTooltip formatCurrency={formatCurrency} />} />
              <Legend wrapperStyle={{ fontSize: '12px', color: tickFill }} />
              <Bar
                dataKey="netInvestedAmount"
                name={t('Net Invested')}
                fill="var(--comparison)"
                radius={[3, 3, 0, 0]}
              />
              <Bar
                dataKey="currentValue"
                name={t('Current Value')}
                fill="var(--equity)"
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
