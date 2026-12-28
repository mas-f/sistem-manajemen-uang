"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MonthlyCashflowPoint } from "@/lib/reports";
import { formatRupiah } from "@/lib/money";

function formatCompactAxis(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (abs >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}jt`;
  }
  if (abs >= 1_000) {
    return `${Math.round(value / 1_000)}rb`;
  }
  return String(value);
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    dataKey?: string;
    value?: number;
    payload?: MonthlyCashflowPoint;
  }>;
}

function CashflowTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-md border border-slate-200 bg-white px-3 py-2.5 text-xs">
      <p className="font-medium text-slate-900">{point.fullLabel}</p>
      <div className="mt-2 space-y-1">
        <div className="flex items-center justify-between gap-6">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="size-2 rounded-full bg-emerald-700" />
            Pemasukan
          </span>
          <span className="font-mono font-medium tabular-nums text-emerald-700">
            {formatRupiah(point.income)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-6">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="size-2 rounded-full bg-rose-700" />
            Pengeluaran
          </span>
          <span className="font-mono font-medium tabular-nums text-rose-700">
            {formatRupiah(point.expense)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-6 border-t border-slate-100 pt-1">
          <span className="text-slate-600">Selisih</span>
          <span className="font-mono font-medium tabular-nums text-slate-900">
            {point.net > 0
              ? `+${formatRupiah(point.net)}`
              : formatRupiah(point.net)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function CashflowChart({ data }: { data: MonthlyCashflowPoint[] }) {
  const hasAnyValue = data.some((d) => d.income > 0 || d.expense > 0);

  if (!hasAnyValue) {
    return (
      <div className="flex h-64 items-center justify-center rounded-md border border-dashed border-slate-200 bg-slate-50/40 text-center">
        <p className="text-xs text-slate-500">
          Belum ada data pemasukan atau pengeluaran pada periode ini.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-5 text-xs text-slate-600">
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-emerald-700" />
          <span>Pemasukan</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-rose-700" />
          <span>Pengeluaran</span>
        </span>
      </div>

      <div className="h-64 w-full sm:h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            barGap={4}
            barCategoryGap="24%"
          >
            <CartesianGrid
              stroke="#E2E8F0"
              strokeDasharray="3 3"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              axisLine={{ stroke: "#E2E8F0" }}
              tickLine={false}
              tick={{
                fill: "#64748B",
                fontSize: 11,
                fontFamily: "var(--font-ibm-plex-mono), monospace",
              }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              width={52}
              tickFormatter={formatCompactAxis}
              tick={{
                fill: "#94A3B8",
                fontSize: 11,
                fontFamily: "var(--font-ibm-plex-mono), monospace",
              }}
            />
            <Tooltip
              cursor={{ fill: "#F1F5F9" }}
              content={<CashflowTooltip />}
            />
            <Bar
              dataKey="income"
              name="Pemasukan"
              fill="#047857"
              fillOpacity={0.85}
              radius={[3, 3, 0, 0]}
              maxBarSize={28}
            />
            <Bar
              dataKey="expense"
              name="Pengeluaran"
              fill="#BE123C"
              fillOpacity={0.82}
              radius={[3, 3, 0, 0]}
              maxBarSize={28}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
