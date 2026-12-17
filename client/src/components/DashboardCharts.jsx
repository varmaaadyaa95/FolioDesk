import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePreferences } from '../context/usePreferences';
import { formatDate, formatEnumLabel } from '../utils/formatters';

const EQUITY_COLOR = '#1D4ED8';
const DEBT_COLOR = '#4B5563';

const TREND_RANGES = [
  { id: '1M', label: '1M', months: 1 },
  { id: '3M', label: '3M', months: 3 },
  { id: '6M', label: '6M', months: 6 },
  { id: '1Y', label: '1Y', months: 12 },
  { id: 'ALL', label: 'All', months: null },
];

const shortDateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  timeZone: 'UTC',
});

const monthYearFormatter = new Intl.DateTimeFormat('en-IN', {
  month: 'short',
  year: '2-digit',
  timeZone: 'UTC',
});

function formatAxisDate(value, spanMultiYear) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return spanMultiYear ? monthYearFormatter.format(date) : shortDateFormatter.format(date);
}

function wrapAxisLabel(label, maxCharsPerLine = 16) {
  const words = String(label || '').trim().split(/\s+/);
  if (words.length <= 1) return [String(label || '')];

  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine || !current) {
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

function WrappedYAxisTick({ x, y, payload, fill = '#0F172A' }) {
  const label = String(payload?.value || '');
  const lines = wrapAxisLabel(label, 16);
  const startDy = lines.length > 1 ? -4 : 4;

  return (
    <g transform={`translate(${x},${y})`}>
      <title>{label}</title>
      <text
        x={-6}
        y={0}
        textAnchor="end"
        fill={fill}
        fontSize={12}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {lines.map((line, idx) => (
          <tspan key={`${label}-${idx}`} x={-6} dy={idx === 0 ? startDy : 14}>
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
}

function TrendTooltip({ active, payload, label, formatCurrency }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <p className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
        {formatDate(label)}
      </p>
      <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
        {formatCurrency(payload[0].value)}
      </p>
    </div>
  );
}

function DistributionTooltip({ active, payload, formatCurrency }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{item.assetType}</p>
      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
        {formatEnumLabel(item.category)}
      </p>
      <p className="mt-1 text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
        Current: {formatCurrency(item.value)}
      </p>
      <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
        Invested: {formatCurrency(item.investedAmount)}
      </p>
    </div>
  );
}

function sliceByMonths(data, months) {
  if (!Array.isArray(data) || data.length === 0 || !months) return data || [];
  const latestDate = new Date(data[data.length - 1].date);
  if (Number.isNaN(latestDate.getTime())) return data;
  const cutoff = new Date(latestDate);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - months);
  return data.filter((point) => new Date(point.date) >= cutoff);
}

export function PortfolioTrendChart({ data }) {
  const { formatCurrency, formatCompactCurrency, resolvedTheme } = usePreferences();
  const isDark = resolvedTheme === 'dark';
  const [range, setRange] = useState('ALL');
  const [showTable, setShowTable] = useState(false);

  const rangeAvailability = useMemo(() => {
    const safeData = Array.isArray(data) ? data : [];
    const map = {};
    for (const item of TREND_RANGES) {
      if (!item.months) {
        map[item.id] = safeData.length > 0;
      } else {
        const sliced = sliceByMonths(safeData, item.months);
        map[item.id] = sliced.length >= 2 && sliced.length < safeData.length;
      }
    }
    return map;
  }, [data]);

  const effectiveRange = rangeAvailability[range] ? range : 'ALL';

  const filteredData = useMemo(() => {
    if (!Array.isArray(data) || data.length === 0) return [];
    const selected = TREND_RANGES.find((item) => item.id === effectiveRange);
    if (!selected?.months) return data;
    const sliced = sliceByMonths(data, selected.months);
    return sliced.length >= 2 ? sliced : data;
  }, [data, effectiveRange]);

  const spanMultiYear = useMemo(() => {
    if (filteredData.length < 2) return false;
    const firstYear = new Date(filteredData[0].date).getUTCFullYear();
    const lastYear = new Date(filteredData[filteredData.length - 1].date).getUTCFullYear();
    return firstYear !== lastYear;
  }, [filteredData]);

  const latestPoint = filteredData[filteredData.length - 1];
  const chartAriaLabel = latestPoint
    ? `Portfolio value trend from ${formatDate(filteredData[0].date)} to ${formatDate(latestPoint.date)}, latest snapshot ${formatCurrency(latestPoint.portfolioValue)}`
    : 'Portfolio value trend';

  const gridStroke = isDark ? '#1E293B' : '#F1F5F9';
  const axisStroke = isDark ? '#334155' : '#E2E8F0';
  const tickFill = isDark ? '#94A3B8' : '#475569';
  const dotStroke = isDark ? '#0F172A' : '#FFFFFF';

  return (
    <section
      aria-label="Portfolio Value"
      className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-3">
          <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
            Portfolio Value
          </h2>
          <Link
            to="/performance"
            className="text-xs font-medium text-[#1D4ED8] hover:underline dark:text-blue-400"
          >
            Performance
          </Link>
        </div>

        {data.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            {data.length > 1 && (
              <div role="group" aria-label="Trend timeframe" className="flex items-center gap-1">
                {TREND_RANGES.map((item) => {
                  const enabled = rangeAvailability[item.id];
                  const selected = effectiveRange === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={!enabled}
                      onClick={() => setRange(item.id)}
                      aria-pressed={selected}
                      className={`min-h-11 rounded px-2 text-xs transition md:min-h-7 ${
                        selected
                          ? 'bg-[#EFF4FF] font-semibold text-[#1D4ED8] dark:bg-blue-950/60 dark:text-blue-400'
                          : enabled
                            ? 'font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                            : 'cursor-not-allowed text-slate-300 dark:text-slate-600'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowTable((prev) => !prev)}
              aria-pressed={showTable}
              className="min-h-11 text-xs font-medium text-slate-600 hover:text-slate-900 md:min-h-7 dark:text-slate-400 dark:hover:text-slate-100"
            >
              {showTable ? 'Chart' : 'Table'}
            </button>
          </div>
        )}
      </div>

      {filteredData.length === 0 ? (
        <div className="flex min-h-56 flex-1 flex-col items-center justify-center gap-2 border-t border-slate-100 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <p>No portfolio snapshots recorded yet.</p>
          <Link
            to="/performance"
            className="text-xs font-medium text-[#1D4ED8] hover:underline dark:text-blue-400"
          >
            View performance analytics
          </Link>
        </div>
      ) : showTable ? (
        <div className="max-h-64 overflow-auto border-t border-slate-200 dark:border-slate-800">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-[#F8FAFC] text-slate-500 dark:bg-slate-950 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2 font-semibold">Snapshot Date</th>
                <th className="px-3 py-2 text-right font-semibold">Total AUM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredData.map((point) => (
                <tr key={point.date}>
                  <td className="px-3 py-2 tabular-nums text-slate-500 dark:text-slate-400">
                    {formatDate(point.date)}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(point.portfolioValue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="h-64 w-full pt-2" role="img" aria-label={chartAriaLabel}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={filteredData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid stroke={gridStroke} vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(val) => formatAxisDate(val, spanMultiYear)}
                minTickGap={28}
                padding={{ left: 12, right: 12 }}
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
              <Tooltip content={<TrendTooltip formatCurrency={formatCurrency} />} />
              <Line
                type="monotone"
                dataKey="portfolioValue"
                stroke={EQUITY_COLOR}
                strokeWidth={2}
                dot={{ r: 3, fill: EQUITY_COLOR, strokeWidth: 2, stroke: dotStroke }}
                activeDot={{ r: 5, fill: EQUITY_COLOR }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export function AssetAllocationChart({ data }) {
  const { formatCurrency } = usePreferences();
  const [showTable, setShowTable] = useState(false);
  const hasValue = data.some((item) => item.value > 0);
  const chartSummary = data
    .map((item) => `${item.name} ${item.percentage}% (${formatCurrency(item.value)})`)
    .join(', ');

  return (
    <section
      aria-label="Asset Allocation"
      className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
            Asset Allocation
          </h2>
          <Link
            to="/asset-allocation"
            className="text-xs font-medium text-[#1D4ED8] hover:underline dark:text-blue-400"
          >
            Details
          </Link>
        </div>

        {hasValue && (
          <button
            type="button"
            onClick={() => setShowTable((prev) => !prev)}
            aria-pressed={showTable}
            className="min-h-11 text-xs font-medium text-slate-600 hover:text-slate-900 md:min-h-7 dark:text-slate-400 dark:hover:text-slate-100"
          >
            {showTable ? 'Bar' : 'Table'}
          </button>
        )}
      </div>

      {!hasValue ? (
        <div className="flex min-h-40 flex-1 flex-col items-center justify-center gap-2 border-t border-slate-100 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <p>No active holdings.</p>
          <Link
            to="/investments"
            className="text-xs font-medium text-[#1D4ED8] hover:underline dark:text-blue-400"
          >
            Add an investment
          </Link>
        </div>
      ) : showTable ? (
        <div className="overflow-auto border-t border-slate-200 dark:border-slate-800">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-[#F8FAFC] text-slate-500 dark:bg-slate-950 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2 font-semibold">Category</th>
                <th className="px-3 py-2 text-right font-semibold">Weight</th>
                <th className="px-3 py-2 text-right font-semibold">Valuation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.map((item) => (
                <tr key={item.category}>
                  <td className="px-3 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                    {item.name}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-slate-500 dark:text-slate-400">
                    {item.percentage}%
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(item.value)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Proportional Equity vs Debt bar */}
          <div
            role="img"
            aria-label={`Asset allocation bar: ${chartSummary}`}
            className="flex h-3 w-full overflow-hidden rounded-xs bg-slate-100 dark:bg-slate-800"
          >
            {data.map((item) => (
              <div
                key={item.category}
                style={{
                  width: `${Math.max(0, Number(item.percentage) || 0)}%`,
                  backgroundColor: item.category === 'EQUITY' ? EQUITY_COLOR : DEBT_COLOR,
                }}
              />
            ))}
          </div>

          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.map((item) => (
              <li
                key={item.category}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 shrink-0 rounded-xs"
                    style={{
                      backgroundColor: item.category === 'EQUITY' ? EQUITY_COLOR : DEBT_COLOR,
                    }}
                  />
                  <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {item.name}
                  </span>
                  <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {item.percentage}%
                  </span>
                </div>
                <span className="text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatCurrency(item.value)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function InvestmentDistributionChart({ data }) {
  const { formatCurrency, formatCompactCurrency, resolvedTheme } = usePreferences();
  const isDark = resolvedTheme === 'dark';
  const [showTable, setShowTable] = useState(false);
  const chartHeight = Math.max(220, data.length * 52);
  const topAsset = data[0];
  const chartAriaLabel = topAsset
    ? `Distribution by asset type across ${data.length} types; largest is ${topAsset.assetType} at ${formatCurrency(topAsset.value)}`
    : 'Distribution by asset type';

  const gridStroke = isDark ? '#1E293B' : '#F1F5F9';
  const axisStroke = isDark ? '#334155' : '#E2E8F0';
  const tickFill = isDark ? '#94A3B8' : '#475569';
  const yLabelFill = isDark ? '#E2E8F0' : '#0F172A';

  return (
    <section
      aria-label="Distribution by Asset Type"
      className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
          Distribution by Asset Type
        </h2>

        <div className="flex flex-wrap items-center gap-4">
          <div
            className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400"
            aria-label="Asset category legend"
          >
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#1D4ED8]" aria-hidden="true" />
              Equity
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#4B5563]" aria-hidden="true" />
              Debt
            </span>
          </div>

          {data.length > 0 && (
            <button
              type="button"
              onClick={() => setShowTable((prev) => !prev)}
              aria-pressed={showTable}
              className="min-h-11 text-xs font-medium text-slate-600 hover:text-slate-900 md:min-h-7 dark:text-slate-400 dark:hover:text-slate-100"
            >
              {showTable ? 'Chart' : 'Table'}
            </button>
          )}
        </div>
      </div>

      {data.length === 0 ? (
        <div className="flex min-h-48 flex-1 flex-col items-center justify-center gap-2 border-t border-slate-100 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <p>No investment distribution data available yet.</p>
          <Link
            to="/investments"
            className="text-xs font-medium text-[#1D4ED8] hover:underline dark:text-blue-400"
          >
            Record a holding
          </Link>
        </div>
      ) : showTable ? (
        <div className="max-h-72 overflow-auto border-t border-slate-200 dark:border-slate-800">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-[#F8FAFC] text-slate-500 dark:bg-slate-950 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2 font-semibold">Asset Type</th>
                <th className="px-3 py-2 font-semibold">Category</th>
                <th className="px-3 py-2 text-right font-semibold">Invested</th>
                <th className="px-3 py-2 text-right font-semibold">Current</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.map((item) => (
                <tr key={item.assetType}>
                  <td className="px-3 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                    {item.assetType}
                  </td>
                  <td className="px-3 py-2.5 text-slate-500 dark:text-slate-400">
                    {formatEnumLabel(item.category)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-slate-500 dark:text-slate-400">
                    {formatCurrency(item.investedAmount)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(item.value)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div
          className="w-full"
          style={{ height: `${chartHeight}px` }}
          role="img"
          aria-label={chartAriaLabel}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
            >
              <CartesianGrid stroke={gridStroke} horizontal={false} />
              <XAxis
                type="number"
                tickFormatter={formatCompactCurrency}
                tick={{ fontSize: 12, fill: tickFill, style: { fontVariantNumeric: 'tabular-nums' } }}
                axisLine={{ stroke: axisStroke }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="assetType"
                width={148}
                interval={0}
                tick={<WrappedYAxisTick fill={yLabelFill} />}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<DistributionTooltip formatCurrency={formatCurrency} />} />
              <Bar dataKey="value" radius={[0, 3, 3, 0]} maxBarSize={22}>
                {data.map((entry) => (
                  <Cell
                    key={entry.assetType}
                    fill={entry.category === 'EQUITY' ? EQUITY_COLOR : DEBT_COLOR}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
