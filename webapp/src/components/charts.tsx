import {
  CartesianGrid,
  Line,
  LineChart as RLineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface Series {
  key: string;
  label: string;
  color: string;
}

const day = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/** Daily line chart: thin lines, light grid, no dots, tabular tooltip. */
export function LineChart<T extends { date: string }>({
  data,
  series,
  height = 240,
  label,
}: {
  data: T[];
  series: Series[];
  height?: number;
  label: string;
}) {
  return (
    <figure aria-label={label} className="w-full">
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <RLineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
            <CartesianGrid stroke="var(--color-line)" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={day}
              tick={{ fontSize: 12, fill: 'var(--color-muted)' }}
              tickLine={false}
              axisLine={false}
              minTickGap={24}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 12, fill: 'var(--color-muted)' }}
              tickLine={false}
              axisLine={false}
              width={44}
            />
            <Tooltip
              labelFormatter={(d) => day(String(d))}
              contentStyle={{
                borderRadius: 8,
                border: '1px solid var(--color-line)',
                fontSize: 13,
                fontVariantNumeric: 'tabular-nums',
              }}
            />
            {series.map((s) => (
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.label}
                stroke={s.color}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            ))}
          </RLineChart>
        </ResponsiveContainer>
      </div>
      {series.length > 1 && (
        <figcaption className="mt-2 flex gap-4 text-small text-muted">
          {series.map((s) => (
            <span key={s.key} className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded" style={{ background: s.color }} aria-hidden />{' '}
              {s.label}
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  );
}

/** Horizontal bar list (top N), no chart library needed. */
export function BarList({
  items,
  emptyLabel,
}: {
  items: { key: string; label: React.ReactNode; value: number }[];
  emptyLabel: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  if (!items.length) return <p className="text-small text-muted">{emptyLabel}</p>;
  return (
    <ul className="flex flex-col gap-3">
      {items.map((i) => (
        <li key={i.key}>
          <div className="flex justify-between gap-3 text-body">
            <span className="min-w-0 truncate">{i.label}</span>
            <span className="tabular text-ink">{i.value.toLocaleString()}</span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-canvas">
            <div
              className="h-full rounded-full bg-ink"
              style={{ width: `${(i.value / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
