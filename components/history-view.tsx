"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Paperclip,
  Plus,
  RotateCcw,
  Search,
} from "lucide-react";
import type { TransactionType } from "@/app/generated/prisma/enums";
import type { HistoryPageData, TransactionRecord } from "@/lib/transactions";
import { formatRupiah, formatSignedRupiah } from "@/lib/money";
import { formatJakartaDayHeader } from "@/lib/date";
import { cn } from "@/lib/utils";
import { TransactionFormModal } from "@/components/transaction-form-modal";

interface HistoryViewProps {
  data: HistoryPageData;
  initialFilters: {
    type: "ALL" | TransactionType;
    walletId: string;
    categoryId: string;
    search: string;
  };
}

interface DayGroup {
  key: string;
  label: string;
  net: number;
  items: TransactionRecord[];
}

function TransactionIcon({ type }: { type: TransactionType }) {
  if (type === "INCOME") {
    return (
      <ArrowDownLeft
        className="size-4 shrink-0 text-emerald-700"
        strokeWidth={1.5}
      />
    );
  }
  if (type === "EXPENSE") {
    return (
      <ArrowUpRight
        className="size-4 shrink-0 text-rose-700"
        strokeWidth={1.5}
      />
    );
  }
  return (
    <ArrowLeftRight
      className="size-4 shrink-0 text-slate-500"
      strokeWidth={1.5}
    />
  );
}

function groupByDay(items: TransactionRecord[]): DayGroup[] {
  const groups = new Map<string, DayGroup>();

  for (const tx of items) {
    let group = groups.get(tx.occurredDateKey);
    if (!group) {
      group = {
        key: tx.occurredDateKey,
        label: formatJakartaDayHeader(tx.occurredAt),
        net: 0,
        items: [],
      };
      groups.set(tx.occurredDateKey, group);
    }

    group.items.push(tx);
    if (tx.type === "INCOME") {
      group.net += tx.amount;
    } else if (tx.type === "EXPENSE") {
      group.net -= tx.amount;
    } else if (tx.type === "TRANSFER" && tx.adminFee > 0) {
      group.net -= tx.adminFee;
    }
  }

  return Array.from(groups.values());
}

export function HistoryView({ data, initialFilters }: HistoryViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [searchInput, setSearchInput] = useState(initialFilters.search);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);
  const [isFiltering, startFilterTransition] = useTransition();
  const isFirstSearchRender = useRef(true);

  function updateQuery(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (!value || value === "ALL") {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    }
    const queryString = params.toString();
    startFilterTransition(() => {
      router.replace(queryString ? `${pathname}?${queryString}` : pathname, {
        scroll: false,
      });
    });
  }

  // Debounce pencarian catatan agar tidak membebani server
  useEffect(() => {
    if (isFirstSearchRender.current) {
      isFirstSearchRender.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      const trimmed = searchInput.trim();
      const currentQ = searchParams.get("q") ?? "";
      if (trimmed !== currentQ) {
        updateQuery({ q: trimmed || null, limit: null });
      }
    }, 300);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  function handleShiftMonth(delta: -1 | 1) {
    let nextMonth = data.month + delta;
    let nextYear = data.year;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    updateQuery({
      year: String(nextYear),
      month: String(nextMonth),
      limit: null,
    });
  }

  function handleResetFilters() {
    setSearchInput("");
    updateQuery({
      type: null,
      wallet: null,
      category: null,
      q: null,
      limit: null,
    });
  }

  function openCreateModal() {
    setEditingTx(null);
    setModalOpen(true);
  }

  function openEditModal(tx: TransactionRecord) {
    setEditingTx(tx);
    setModalOpen(true);
  }

  const hasActiveFilters =
    initialFilters.type !== "ALL" ||
    Boolean(initialFilters.walletId) ||
    Boolean(initialFilters.categoryId) ||
    Boolean(initialFilters.search);

  const grouped = groupByDay(data.items);

  return (
    <div className="space-y-8">
      {/* Header 1 baris: Judul + Pemilih Bulan & CTA */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="hidden md:block">
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-slate-900">
            Riwayat
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            {data.periodLabel} · {data.totalCount} transaksi
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 md:justify-end">
          {/* Pemilih Bulan */}
          <div className="inline-flex h-10 items-center rounded-md border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => handleShiftMonth(-1)}
              aria-label="Bulan sebelumnya"
              className="flex h-full w-9 cursor-pointer items-center justify-center text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              <ChevronLeft className="size-4" strokeWidth={1.5} />
            </button>
            <span className="min-w-33 px-2 text-center text-xs font-medium text-slate-900">
              {data.periodLabel}
            </span>
            <button
              type="button"
              onClick={() => handleShiftMonth(1)}
              aria-label="Bulan berikutnya"
              className="flex h-full w-9 cursor-pointer items-center justify-center text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              <ChevronRight className="size-4" strokeWidth={1.5} />
            </button>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md bg-slate-900 px-3.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 md:px-4"
          >
            <Plus className="size-4" strokeWidth={1.75} />
            <span className="hidden sm:inline">Catat transaksi</span>
            <span className="sm:hidden">Catat</span>
          </button>
        </div>
      </div>

      {/* Strip Ringkasan Periode */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 border-y border-slate-200 md:grid-cols-3 md:divide-x md:divide-y-0">
        <div className="py-4 md:pr-6">
          <p className="text-xs font-medium text-slate-600">Pemasukan</p>
          <p className="mt-1 font-mono text-xl leading-[1.2] font-medium tracking-[-0.02em] tabular-nums text-emerald-700">
            {data.summary.income > 0
              ? `+${formatRupiah(data.summary.income)}`
              : formatRupiah(0)}
          </p>
        </div>

        <div className="py-4 md:px-6">
          <p className="text-xs font-medium text-slate-600">Pengeluaran</p>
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
      </div>

      {/* Bar Filter & Pencarian */}
      <div className="space-y-3">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {/* Pencarian Catatan */}
          <div className="relative">
            {isFiltering ? (
              <Loader2
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 animate-spin text-slate-600"
                strokeWidth={1.75}
              />
            ) : (
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
                strokeWidth={1.5}
              />
            )}
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari catatan..."
              aria-label="Cari catatan transaksi"
              className="h-10 w-full rounded-md border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>

          {/* Filter Tipe */}
          <select
            aria-label="Filter tipe transaksi"
            value={initialFilters.type}
            onChange={(e) => updateQuery({ type: e.target.value, limit: null })}
            className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
          >
            <option value="ALL">Semua tipe</option>
            <option value="EXPENSE">Keluar</option>
            <option value="INCOME">Masuk</option>
            <option value="TRANSFER">Transfer</option>
          </select>

          {/* Filter Dompet */}
          <select
            aria-label="Filter dompet"
            value={initialFilters.walletId}
            onChange={(e) =>
              updateQuery({ wallet: e.target.value || null, limit: null })
            }
            className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
          >
            <option value="">Semua dompet</option>
            {data.formOptions.wallets.map((wallet) => (
              <option key={wallet.id} value={wallet.id}>
                {wallet.name}
              </option>
            ))}
          </select>

          {/* Filter Kategori */}
          <select
            aria-label="Filter kategori"
            value={initialFilters.categoryId}
            onChange={(e) =>
              updateQuery({ category: e.target.value || null, limit: null })
            }
            className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
          >
            <option value="">Semua kategori</option>
            {data.formOptions.categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        {hasActiveFilters || isFiltering ? (
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="inline-flex items-center gap-2">
              {isFiltering ? (
                <>
                  <Loader2
                    className="size-3.5 animate-spin text-slate-600"
                    strokeWidth={1.75}
                  />
                  <span>Memuat hasil...</span>
                </>
              ) : (
                `Menampilkan ${data.totalCount} transaksi sesuai filter`
              )}
            </span>
            {hasActiveFilters ? (
              <button
                type="button"
                disabled={isFiltering}
                onClick={handleResetFilters}
                className="inline-flex cursor-pointer items-center gap-1 font-medium text-slate-700 hover:text-slate-900 disabled:opacity-50"
              >
                <RotateCcw className="size-3" strokeWidth={1.5} />
                <span>Reset filter</span>
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Daftar Transaksi Dikelompokkan Per Tanggal */}
      <div className="relative">
        {isFiltering ? (
          <div
            role="status"
            aria-live="polite"
            className="absolute inset-0 z-10 flex items-start justify-center rounded-lg bg-slate-50/60 pt-16 backdrop-blur-[1px]"
          >
            <div className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700">
              <Loader2
                className="size-4 animate-spin text-slate-700"
                strokeWidth={1.75}
              />
              <span>Memuat transaksi...</span>
            </div>
          </div>
        ) : null}

        {grouped.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white/50 p-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              {hasActiveFilters
                ? "Tidak ada transaksi yang cocok"
                : `Belum ada transaksi di ${data.periodLabel}`}
            </p>
            <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
              {hasActiveFilters
                ? "Coba ubah kata kunci pencarian atau reset filter untuk melihat seluruh catatan bulan ini."
                : "Catat uang masuk, pengeluaran harian, atau transfer antar dompet untuk mulai mengisi buku besar Anda."}
            </p>
            <div className="mt-5">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
                >
                  <RotateCcw className="size-3.5" strokeWidth={1.5} />
                  <span>Reset filter</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800"
                >
                  <Plus className="size-4" strokeWidth={1.75} />
                  <span>Catat transaksi</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              {grouped.map((group, groupIndex) => (
                <div key={group.key}>
                  <div
                    className={cn(
                      "flex items-center justify-between bg-slate-50/80 px-4 py-2",
                      groupIndex === 0
                        ? "border-b border-slate-200"
                        : "border-y border-slate-200"
                    )}
                  >
                    <span className="text-xs font-medium text-slate-600">
                      {group.label}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-slate-600">
                      {group.net > 0
                        ? `+${formatRupiah(group.net)}`
                        : formatRupiah(group.net)}
                    </span>
                  </div>

                  <ul className="divide-y divide-slate-200">
                    {group.items.map((tx) => {
                      const title =
                        tx.type === "TRANSFER"
                          ? `${tx.walletName} → ${tx.destinationWalletName ?? "Dompet"}`
                          : (tx.categoryName ?? "Tanpa kategori");

                      const metaParts: string[] = [];
                      if (tx.type !== "TRANSFER") {
                        metaParts.push(tx.walletName);
                      } else if (tx.adminFee > 0) {
                        metaParts.push(
                          `Biaya admin ${formatRupiah(tx.adminFee)}`
                        );
                      }
                      if (tx.note) {
                        metaParts.push(tx.note);
                      }

                      return (
                        <li key={tx.id}>
                          <button
                            type="button"
                            onClick={() => openEditModal(tx)}
                            className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-slate-50 md:h-13"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <TransactionIcon type={tx.type} />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <p className="truncate text-sm font-medium text-slate-900">
                                    {title}
                                  </p>
                                  {tx.receiptUrl ? (
                                    <Paperclip
                                      aria-label="Memiliki bukti transaksi"
                                      className="size-3.5 shrink-0 text-slate-400"
                                      strokeWidth={1.5}
                                    />
                                  ) : null}
                                </div>
                                {metaParts.length > 0 ? (
                                  <p className="truncate text-xs text-slate-500">
                                    {metaParts.join(" · ")}
                                  </p>
                                ) : null}
                              </div>
                            </div>

                            <span
                              className={cn(
                                "shrink-0 text-right font-mono text-sm font-medium tracking-[-0.02em] tabular-nums",
                                tx.type === "INCOME"
                                  ? "text-emerald-700"
                                  : tx.type === "EXPENSE"
                                    ? "text-rose-700"
                                    : "text-slate-600"
                              )}
                            >
                              {formatSignedRupiah(tx.amount, tx.type)}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>

            {data.hasMore ? (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  disabled={isFiltering}
                  onClick={() =>
                    updateQuery({ limit: String(data.limit + 30) })
                  }
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isFiltering ? (
                    <Loader2
                      className="size-3.5 animate-spin"
                      strokeWidth={1.75}
                    />
                  ) : null}
                  <span>
                    Muat lebih banyak ({data.totalCount - data.items.length}{" "}
                    lainnya)
                  </span>
                </button>
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Modal Tambah / Edit / Hapus Transaksi */}
      <TransactionFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
        options={data.formOptions}
        editingTransaction={editingTx}
      />
    </div>
  );
}
