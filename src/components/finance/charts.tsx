"use client";

import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export type Series = {
  key: string;
  label: string;
  color: string;
  /** "area" = line with a 10% wash, "line" = plain line. */
  kind?: "area" | "line";
};

export type Formatter = (value: number) => string;

export type TrendChartProps<T extends { bucket: string }> = {
  data: T[];
  series: Series[];
  format: Formatter;
  height?: number;
};

export type ColumnChartProps<T extends Record<string, unknown>> = {
  data: T[];
  xKey?: string;
  series: Series[];
  format: Formatter;
  stacked?: boolean;
  height?: number;
  xFormatter?: (value: string) => string;
};

export function Legend({ items, className }: { items: { label: string; color: string }[]; className?: string }) {
  return (
    <ul className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground", className)}>
      {items.map((item) => (
        <li key={item.label} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: item.color }} aria-hidden />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/**
 * The chart library is the largest file on the finance pages, so it arrives after
 * the numbers. The placeholder has the chart's height; nothing moves when it lands.
 */
const loadCharts = () => import("./charts-recharts");

type ChartProps = { series: Series[]; height?: number };

function LazyChart<P extends ChartProps>({
  pick,
  props,
}: {
  pick: (charts: Awaited<ReturnType<typeof loadCharts>>) => ComponentType<P>;
  props: P;
}) {
  const [Chart, setChart] = useState<ComponentType<P> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    loadCharts().then(
      (charts) => active && setChart(() => pick(charts)),
      () => active && setFailed(true)
    );
    return () => {
      active = false;
    };
    // `pick` always names the same chart for a given component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (Chart) return <Chart {...props} />;
  const { series, height = 260 } = props;
  return (
    <div className="space-y-3">
      {series.length > 1 && <Legend items={series} />}
      {failed ? (
        <div style={{ height }} className="flex items-center justify-center text-xs text-muted-foreground">
          The chart could not be loaded. Refresh the page.
        </div>
      ) : (
        <Skeleton style={{ height }} className="w-full" role="status" aria-label="Loading chart" />
      )}
    </div>
  );
}

/** Time series: lines/areas over date buckets, with a crosshair tooltip. */
export function TrendChart<T extends { bucket: string }>(props: TrendChartProps<T>) {
  return <LazyChart pick={(charts) => charts.TrendChart as ComponentType<TrendChartProps<T>>} props={props} />;
}

/** Vertical columns over buckets, stacked or grouped. */
export function ColumnChart<T extends Record<string, unknown>>(props: ColumnChartProps<T>) {
  return <LazyChart pick={(charts) => charts.ColumnChart as ComponentType<ColumnChartProps<T>>} props={props} />;
}

export type BarListItem = {
  key: string;
  label: ReactNode;
  value: number;
  color?: string;
  /** Text shown at the bar end; defaults to the formatted value. */
  display?: ReactNode;
  secondary?: ReactNode;
};

/** Ranked horizontal bars with labels in text ink; hover shows the full value. */
export function BarList({
  items,
  format,
  max,
  emptyText = "No data for this period.",
}: {
  items: BarListItem[];
  format: Formatter;
  max?: number;
  emptyText?: string;
}) {
  if (!items.length) return <p className="py-8 text-center text-xs text-muted-foreground">{emptyText}</p>;
  const top = max ?? Math.max(...items.map((i) => Math.abs(i.value)), 1);
  return (
    <ul className="space-y-2.5">
      {items.map((item) => {
        const pct = Math.max(0, Math.min(100, (Math.abs(item.value) / top) * 100));
        return (
          <li key={item.key} className="group" title={`${typeof item.label === "string" ? item.label : ""} ${format(item.value)}`}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-xs">
              <span className="min-w-0 truncate font-medium text-foreground">{item.label}</span>
              <span className="shrink-0 tabular-nums text-foreground">
                {item.display ?? format(item.value)}
                {item.secondary && <span className="ml-1.5 text-muted-foreground">{item.secondary}</span>}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-muted">
              <div
                className="h-2 rounded-full transition-[filter] group-hover:brightness-110"
                style={{ width: `${pct}%`, minWidth: item.value ? 4 : 0, background: item.color ?? "var(--viz-1)" }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** A single 100% bar split into parts, e.g. payment mix. */
export function ShareBar({ parts, format }: { parts: { key: string; label: string; value: number; color: string }[]; format: Formatter }) {
  const total = parts.reduce((s, p) => s + Math.max(0, p.value), 0);
  if (!total) return <p className="py-4 text-center text-xs text-muted-foreground">No data for this period.</p>;
  return (
    <div className="space-y-3">
      <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full">
        {parts
          .filter((p) => p.value > 0)
          .map((p) => (
            <div
              key={p.key}
              title={`${p.label}: ${format(p.value)} (${((p.value / total) * 100).toFixed(1)}%)`}
              style={{ width: `${(p.value / total) * 100}%`, background: p.color }}
            />
          ))}
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs sm:grid-cols-3">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center justify-between gap-2">
            <span className="inline-flex min-w-0 items-center gap-1.5 text-muted-foreground">
              <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: p.color }} aria-hidden />
              <span className="truncate">{p.label}</span>
            </span>
            <span className="shrink-0 tabular-nums font-medium">{((p.value / total) * 100).toFixed(0)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Tiny inline trend line for table rows. */
export function Sparkline({ values, color = "var(--viz-1)", width = 96, height = 24 }: { values: number[]; color?: string; width?: number; height?: number }) {
  if (values.length < 2) return <span className="text-xs text-muted-foreground">—</span>;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = width / (values.length - 1);
  const points = values.map((v, i) => `${(i * step).toFixed(1)},${(height - 2 - ((v - min) / span) * (height - 4)).toFixed(1)}`);
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="overflow-visible">
      <polyline points={points.join(" ")} fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
