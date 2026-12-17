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
import { formatDate } from '../utils/formatters';

function formatShortFundAlias(name = '') {
  return String(name)
    .replace(/\s*-\s*(Direct|Regular)\s*(Plan)?\s*(-\s*)?(Growth|IDCW|Dividend)?$/i, '')
    .replace(/\s+(Fund|Plan)$/i, '')
    .trim();
}

function wrapTwoLines(text, maxLineLen = 14) {
  const words = String(text || '').trim().split(/\s+/);
  if (words.length <= 1) return [String(text || '')];

  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxLineLen || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  if (lines.length > 2) {
    return [lines[0], lines.slice(1).join(' ')];
  }
  return lines;
}

function WrappedXAxisTick({ x, y, payload, fill = '#475569' }) {
  const fullLabel = String(payload?.value || '');
  const alias = formatShortFundAlias(fullLabel);
  const lines = wrapTwoLines(alias, 15);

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
      <p className="text-[11px] tabular-nums text-[#1D4ED8] dark:text-blue-400">
        Actual snapshot ({item.snapshotClientsCount}{' '}
        {item.snapshotClientsCount === 1 ? 'client' : 'clients'})
      </p>
    </div>
  );
}

function ContributionsTooltip({ active, payload, label, formatCurrency }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <p className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
        {formatDate(label)}
      </p>
      <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
        Cumulative Net: {formatCurrency(item.cumulativeNetInvested)}
      </p>
      {item.contributions > 0 && (
        <p className="text-xs tabular-nums text-[#15803D] dark:text-emerald-400">
          + Inflow: {formatCurrency(item.contributions)}
        </p>
      )}
      {item.redemptions > 0 && (
        <p className="text-xs tabular-nums text-[#B91C1C] dark:text-rose-400">
          - Redemption: {formatCurrency(item.redemptions)}
        </p>
      )}
    </div>
  );
}

function CurrencyComparisonTooltip({ active, payload, label, formatCurrency }) {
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
                : 'N/A'}
            </span>
          </p>
        ))}
      </div>
    </div>
  );
}

export function PortfolioValueHistoryChart({ data }) {
  const { formatCurrency, formatCompactCurrency, resolvedTheme } = usePreferences();
  const isDark = resolvedTheme === 'dark';
  const gridStroke = isDark ? '#1E293B' : '#F1F5F9';
  const axisStroke = isDark ? '#334155' : '#E2E8F0';
  const tickFill = isDark ? '#94A3B8' : '#475569';
  const dotStroke = isDark ? '#0F172A' : '#FFFFFF';

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-100">
        Portfolio Value Over Time
      </h2>

      {data.length === 0 ? (
        <div className="flex h-64 items-center justify-center px-4 text-center text-sm text-slate-500 dark:text-slate-400">
          No historical portfolio snapshots recorded in this timeframe.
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
                name="Portfolio Value"
                stroke="#1D4ED8"
                strokeWidth={2.25}
                dot={{ r: 3.5, fill: '#1D4ED8', strokeWidth: 2, stroke: dotStroke }}
                activeDot={{ r: 5.5, fill: '#1D4ED8' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export function ContributionsOverTimeChart({ data }) {
  const { formatCurrency, formatCompactCurrency, resolvedTheme } = usePreferences();
  const isDark = resolvedTheme === 'dark';
  const gridStroke = isDark ? '#1E293B' : '#F1F5F9';
  const axisStroke = isDark ? '#334155' : '#E2E8F0';
  const tickFill = isDark ? '#94A3B8' : '#475569';
  const areaFill = isDark ? '#172554' : '#EFF4FF';

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-100">
        Investment Contributions Over Time
      </h2>

      {data.length === 0 ? (
        <div className="flex h-64 items-center justify-center px-4 text-center text-sm text-slate-500 dark:text-slate-400">
          No investment transactions recorded in this timeframe.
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
                name="Cumulative Net Invested"
                stroke="#1D4ED8"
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
  const { formatCurrency, formatCompactCurrency, resolvedTheme } = usePreferences();
  const isDark = resolvedTheme === 'dark';
  const gridStroke = isDark ? '#1E293B' : '#F1F5F9';
  const axisStroke = isDark ? '#334155' : '#E2E8F0';
  const tickFill = isDark ? '#94A3B8' : '#475569';

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-100">
        Monthly Investment History
      </h2>

      {data.length === 0 ? (
        <div className="flex h-64 items-center justify-center px-4 text-center text-sm text-slate-500 dark:text-slate-400">
          No monthly transaction activity in this timeframe.
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 16, left: 4, bottom: 4 }}>
              <CartesianGrid stroke={gridStroke} vertical={false} />
              <XAxis
                dataKey="label"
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
              <Bar dataKey="purchases" name="Purchases" fill="#475569" radius={[3, 3, 0, 0]} />
              <Bar dataKey="sips" name="SIPs" fill="#1D4ED8" radius={[3, 3, 0, 0]} />
              <Bar dataKey="redemptions" name="Redemptions" fill="#B91C1C" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export function ValueVsInvestedChart({ data }) {
  const { formatCurrency, formatCompactCurrency, resolvedTheme } = usePreferences();
  const isDark = resolvedTheme === 'dark';
  const gridStroke = isDark ? '#1E293B' : '#F1F5F9';
  const axisStroke = isDark ? '#334155' : '#E2E8F0';
  const tickFill = isDark ? '#94A3B8' : '#475569';

  return (
    <section className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-100">
        Current Value vs Net Invested Amount
      </h2>

      {data.length === 0 ? (
        <div className="flex h-64 items-center justify-center px-4 text-center text-sm text-slate-500 dark:text-slate-400">
          No active holdings to compare.
        </div>
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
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
                name="Net Invested"
                fill="#94A3B8"
                radius={[3, 3, 0, 0]}
              />
              <Bar
                dataKey="currentValue"
                name="Current Value"
                fill="#1D4ED8"
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
