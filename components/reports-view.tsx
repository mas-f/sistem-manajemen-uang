"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Download, Loader2, Printer } from "lucide-react";
import type {
  CategoryBreakdownItem,
  ReportData,
  ReportPreset,
} from "@/lib/reports";
import type { SelectWalletOption } from "@/lib/transactions";
import { formatRupiah } from "@/lib/money";
import { cn } from "@/lib/utils";
import { CashflowChart } from "@/components/cashflow-chart";
import { CategoryIcon } from "@/components/category-icon";

const PRESETS: Array<{ value: ReportPreset; label: string }> = [
  { value: "1m", label: "Bulan ini" },
  { value: "3m", label: "3 Bulan" },
  { value: "6m", label: "6 Bulan" },
  { value: "12m", label: "12 Bulan" },
  { value: "custom", label: "Kustom" },
];

function CategoryBarList({
  items,
  emptyText,
}: {
  items: CategoryBreakdownItem[];
  emptyText: string;
}) {
  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 bg-white/50 p-8 text-center">
        <p className="text-xs text-slate-500">{emptyText}</p>
      </div>
    );
  }

  const maxAmount = items[0]?.amount ?? 1;

  return (
    <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
      {items.map((item) => {
        const barWidth =
          maxAmount > 0 ? Math.max(2, Math.round((item.amount / maxAmount) * 100)) : 0;

        return (
          <li key={item.id} className="space-y-2 px-4 py-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <CategoryIcon name={item.icon} />
                <span className="truncate text-sm font-medium text-slate-900">
                  {item.name}
                </span>
                <span className="shrink-0 text-xs text-slate-400">
                  ({item.count})
                </span>
              </div>

              <div className="flex shrink-0 items-baseline gap-2.5 text-right">
                <span className="font-mono text-sm font-medium tracking-[-0.02em] tabular-nums text-slate-900">
                  {formatRupiah(item.amount)}
                </span>
                <span className="w-9 font-mono text-xs tabular-nums text-slate-500">
                  {item.percentage}%
                </span>
              </div>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-slate-800"
                style={{ width: `${barWidth}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function ReportsView({
  data,
  wallets,
}: {
  data: ReportData;
  wallets: SelectWalletOption[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [customFrom, setCustomFrom] = useState(data.fromKey);
  const [customTo, setCustomTo] = useState(data.toKey);
  const [showCustomInputs, setShowCustomInputs] = useState(
    data.preset === "custom"
  );
  const [isFiltering, startFilterTransition] = useTransition();

  function buildQueryString(overrides: Record<string, string | null>): string {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(overrides)) {
      if (!value) {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    }
    return params.toString();
  }

  function handlePresetSelect(preset: ReportPreset) {
    if (preset === "custom") {
      setShowCustomInputs(true);
      return;
    }
    setShowCustomInputs(false);
    const qs = buildQueryString({ preset, from: null, to: null });
    startFilterTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  }

  function handleApplyCustomRange(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!customFrom || !customTo || customFrom > customTo) return;
    const qs = buildQueryString({
      preset: "custom",
      from: customFrom,
      to: customTo,
    });
    startFilterTransition(() => {
      router.replace(`${pathname}?${qs}`, { scroll: false });
    });
  }

  function handleWalletChange(walletId: string) {
    const qs = buildQueryString({ wallet: walletId || null });
    startFilterTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  }

  // URL export mengikuti filter aktif saat ini
  const exportParams = new URLSearchParams();
  exportParams.set("preset", data.preset);
  if (data.preset === "custom") {
    exportParams.set("from", data.fromKey);
    exportParams.set("to", data.toKey);
  }
  if (data.walletId) {
    exportParams.set("wallet", data.walletId);
  }
  const exportQs = exportParams.toString();
  const csvHref = `/api/export/csv?${exportQs}`;
  const printHref = `/laporan/cetak?${exportQs}`;

  return (
    <div className="space-y-8 md:space-y-10">
      {/* Header 1 baris */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="hidden md:block">
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-slate-900">
            Laporan
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            {data.periodLabel} · {data.walletLabel}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={csvHref}
            download
            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 md:flex-none md:text-sm"
          >
            <Download className="size-4" strokeWidth={1.5} />
            <span>Export CSV</span>
          </a>

          <Link
            href={printHref}
            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-md bg-slate-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 md:flex-none md:text-sm"
          >
            <Printer className="size-4" strokeWidth={1.5} />
            <span>Cetak / PDF</span>
          </Link>
        </div>
      </div>

      {/* Filter Periode & Dompet */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-md border border-slate-200 bg-white p-1">
            {PRESETS.map((p) => {
              const active =
                (p.value === "custom" && showCustomInputs) ||
                (!showCustomInputs && data.preset === p.value);
              return (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => handlePresetSelect(p.value)}
                  className={cn(
                    "h-8 cursor-pointer rounded-sm px-3 text-xs font-medium transition-colors",
                    active
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  )}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <select
            aria-label="Filter dompet laporan"
            value={data.walletId}
            onChange={(e) => handleWalletChange(e.target.value)}
            className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 lg:w-56"
          >
            <option value="">Semua dompet</option>
            {wallets.map((wallet) => (
              <option key={wallet.id} value={wallet.id}>
                {wallet.name}
              </option>
            ))}
          </select>
        </div>

        {showCustomInputs ? (
          <form
            onSubmit={handleApplyCustomRange}
            className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-4"
          >
            <div>
              <label
                htmlFor="report-from"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Dari tanggal
              </label>
              <input
                id="report-from"
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                required
                className="h-9 rounded-md border border-slate-200 bg-white px-3 font-mono text-xs tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="report-to"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Sampai tanggal
              </label>
              <input
                id="report-to"
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                required
                className="h-9 rounded-md border border-slate-200 bg-white px-3 font-mono text-xs tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
            </div>

            <button
              type="submit"
              disabled={!customFrom || !customTo || customFrom > customTo}
              className="inline-flex h-9 cursor-pointer items-center rounded-md bg-slate-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Terapkan rentang
            </button>
          </form>
        ) : null}
      </div>

      {/* Konten Laporan + Indikator Loading Transisi */}
      <div className="relative space-y-8 md:space-y-10">
        {isFiltering ? (
          <div
            role="status"
            aria-live="polite"
            className="absolute inset-0 z-10 flex items-start justify-center rounded-lg bg-slate-50/60 pt-20 backdrop-blur-[1px]"
          >
            <div className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700">
              <Loader2
                className="size-4 animate-spin text-slate-700"
                strokeWidth={1.75}
              />
              <span>Memuat laporan...</span>
            </div>
          </div>
        ) : null}

        {/* Strip Ringkasan Periode */}
        <section
          aria-label="Ringkasan arus kas laporan"
          className="grid grid-cols-1 divide-y divide-slate-200 border-y border-slate-200 md:grid-cols-3 md:divide-x md:divide-y-0"
        >
          <div className="py-4 md:pr-6">
            <p className="text-xs font-medium text-slate-600">Total pemasukan</p>
            <p className="mt-1 font-mono text-xl leading-[1.2] font-medium tracking-[-0.02em] tabular-nums text-emerald-700">
              {data.summary.income > 0
                ? `+${formatRupiah(data.summary.income)}`
                : formatRupiah(0)}
            </p>
          </div>

          <div className="py-4 md:px-6">
            <p className="text-xs font-medium text-slate-600">Total pengeluaran</p>
            <p className="mt-1 font-mono text-xl leading-[1.2] font-medium tracking-[-0.02em] tabular-nums text-rose-700">
              {data.summary.expense > 0
                ? `-${formatRupiah(data.summary.expense)}`
                : formatRupiah(0)}
            </p>
          </div>

          <div className="py-4 md:pl-6">
            <p className="text-xs font-medium text-slate-600">Arus bersih</p>
            <p
              className={cn(
                "mt-1 font-mono text-xl leading-[1.2] font-medium tracking-[-0.02em] tabular-nums",
                data.summary.net > 0
                  ? "text-emerald-700"
                  : data.summary.net < 0
                    ? "text-rose-700"
                    : "text-slate-900"
              )}
            >
              {data.summary.net > 0
                ? `+${formatRupiah(data.summary.net)}`
                : formatRupiah(data.summary.net)}
            </p>
          </div>
        </section>

        {/* Grafik 1 — Arus Kas Bulanan */}
        <section aria-labelledby="heading-grafik-arus" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2
              id="heading-grafik-arus"
              className="text-sm font-semibold tracking-[-0.01em] text-slate-900"
            >
              Arus kas bulanan
            </h2>
            <span className="text-xs text-slate-500">
              {data.summary.transactionCount} transaksi tercatat
            </span>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5 md:p-6">
            <CashflowChart data={data.monthlySeries} />
          </div>
        </section>

        {/* Grafik 2 — Rincian Pengeluaran & Pemasukan per Kategori (Horizontal Bar Monokrom) */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <section
            aria-labelledby="heading-pengeluaran-kat"
            className="space-y-3 lg:col-span-7"
          >
            <div className="flex items-center justify-between">
              <h2
                id="heading-pengeluaran-kat"
                className="text-sm font-semibold tracking-[-0.01em] text-slate-900"
              >
                Pengeluaran per kategori
              </h2>
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {formatRupiah(data.summary.expense)}
              </span>
            </div>

            <CategoryBarList
              items={data.expenseByCategory}
              emptyText="Belum ada pengeluaran pada periode ini."
            />
          </section>

          <section
            aria-labelledby="heading-pemasukan-kat"
            className="space-y-3 lg:col-span-5"
          >
            <div className="flex items-center justify-between">
              <h2
                id="heading-pemasukan-kat"
                className="text-sm font-semibold tracking-[-0.01em] text-slate-900"
              >
                Pemasukan per kategori
              </h2>
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {formatRupiah(data.summary.income)}
              </span>
            </div>

            <CategoryBarList
              items={data.incomeByCategory}
              emptyText="Belum ada pemasukan pada periode ini."
            />
          </section>
        </div>
      </div>
    </div>
  );
}
