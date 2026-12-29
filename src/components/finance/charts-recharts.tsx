"use client";

import type { ReactNode } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatAxisNumber, formatBucket } from "./format";
import { Legend, type Formatter, type Series } from "./charts";

const AXIS_TICK = { fontSize: 11, fill: "var(--muted-foreground)" };

function TooltipBox({
  title,
  rows,
}: {
  title: ReactNode;
  rows: { label: string; value: string; color: string }[];
}) {
  return (
    <div className="min-w-[160px] rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      <p className="mb-1.5 font-medium">{title}</p>
      <div className="space-y-1">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span className="h-2 w-2 rounded-full" style={{ background: row.color }} aria-hidden />
              {row.label}
            </span>
            <span className="font-medium tabular-nums">{row.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Time series: lines/areas over date buckets, with a crosshair tooltip. */
export function TrendChart<T extends { bucket: string }>({
  data,
  series,
  format,
  height = 260,
}: {
  data: T[];
  series: Series[];
  format: Formatter;
  height?: number;
}) {
  return (
    <div className="space-y-3">
      {series.length > 1 && <Legend items={series} />}
      <div style={{ height }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--viz-grid)" strokeWidth={1} />
            <XAxis
              dataKey="bucket"
              tickFormatter={(v) => formatBucket(String(v))}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={{ stroke: "var(--viz-grid)" }}
              minTickGap={24}
            />
            <YAxis
              tickFormatter={(v) => formatAxisNumber(Number(v))}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              width={44}
            />
            <Tooltip
              cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1, strokeOpacity: 0.4 }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <TooltipBox
                    title={formatBucket(String(label), true)}
                    rows={series.map((s) => {
                      const point = payload.find((p) => p.dataKey === s.key);
                      const value = point?.value;
                      return {
                        label: s.label,
                        color: s.color,
                        value: value === null || value === undefined ? "—" : format(Number(value)),
                      };
                    })}
                  />
                ) : null
              }
            />
            {series.map((s) =>
              s.kind === "line" ? (
                <Line
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  stroke={s.color}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
                  isAnimationActive={false}
                  connectNulls
                />
              ) : (
                <Area
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  stroke={s.color}
                  fill={s.color}
                  fillOpacity={0.1}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
                  isAnimationActive={false}
                />
              ),
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** Vertical columns over buckets, stacked or grouped. */
export function ColumnChart<T extends Record<string, unknown>>({
  data,
  xKey = "bucket",
  series,
  format,
  stacked = true,
  height = 260,
  xFormatter = (v: string) => formatBucket(v),
}: {
  data: T[];
  xKey?: string;
  series: Series[];
  format: Formatter;
  stacked?: boolean;
  height?: number;
  xFormatter?: (value: string) => string;
}) {
  return (
    <div className="space-y-3">
      {series.length > 1 && <Legend items={series} />}
      <div style={{ height }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barGap={2}>
            <CartesianGrid vertical={false} stroke="var(--viz-grid)" strokeWidth={1} />
            <XAxis
              dataKey={xKey}
              tickFormatter={(v) => xFormatter(String(v))}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={{ stroke: "var(--viz-grid)" }}
              minTickGap={16}
              interval="preserveStartEnd"
            />
            <YAxis
              tickFormatter={(v) => formatAxisNumber(Number(v))}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              width={44}
            />
            <Tooltip
              cursor={{ fill: "var(--muted)", fillOpacity: 0.5 }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const rows = series
                  .map((s) => {
                    const point = payload.find((p) => p.dataKey === s.key);
                    const value = Number(point?.value ?? 0);
                    return { label: s.label, color: s.color, raw: value, value: format(value) };
                  })
                  .filter((r) => r.raw !== 0 || series.length <= 3);
                const total = rows.reduce((sum, r) => sum + r.raw, 0);
                return (
                  <TooltipBox
                    title={xKey === "bucket" ? formatBucket(String(label), true) : xFormatter(String(label))}
                    rows={
                      stacked && rows.length > 1
                        ? [...rows, { label: "Total", color: "transparent", raw: total, value: format(total) }]
                        : rows
                    }
                  />
                );
              }}
            />
            {series.map((s, i) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                stackId={stacked ? "stack" : undefined}
                fill={s.color}
                maxBarSize={24}
                stroke="var(--card)"
                strokeWidth={stacked ? 1 : 0}
                radius={!stacked || i === series.length - 1 ? [4, 4, 0, 0] : 0}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
