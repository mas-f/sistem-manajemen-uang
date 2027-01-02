"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Building2,
  Paperclip,
  Plus,
  Smartphone,
} from "lucide-react";
import type { DashboardData, RecentTransactionItem } from "@/lib/dashboard";
import type { TransactionFormOptions } from "@/lib/transactions";
import { formatRupiah, formatSignedRupiah } from "@/lib/money";
import { formatJakartaDayHeader, getJakartaDateKey } from "@/lib/date";
import { cn } from "@/lib/utils";
import { TransactionFormModal } from "@/components/transaction-form-modal";

const WALLET_TYPE_LABEL = {
  CASH: "Tunai",
  BANK: "Rekening Bank",
  EWALLET: "E-Wallet",
} as const;

function WalletTypeIcon({ type }: { type: "CASH" | "BANK" | "EWALLET" }) {
  if (type === "CASH") {
    return <Banknote className="size-4 text-slate-400" strokeWidth={1.5} />;
  }
  if (type === "BANK") {
    return <Building2 className="size-4 text-slate-400" strokeWidth={1.5} />;
  }
  return <Smartphone className="size-4 text-slate-400" strokeWidth={1.5} />;
}

function TransactionIcon({
  type,
}: {
  type: RecentTransactionItem["type"];
}) {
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

interface DayGroup {
  key: string;
  label: string;
  net: number;
  items: RecentTransactionItem[];
}

function groupTransactionsByDay(
  transactions: RecentTransactionItem[]
): DayGroup[] {
  const groups = new Map<string, DayGroup>();

  for (const tx of transactions) {
    const key = getJakartaDateKey(tx.occurredAt);
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        label: formatJakartaDayHeader(tx.occurredAt),
        net: 0,
        items: [],
      };
      groups.set(key, group);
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

export function DashboardView({
  data,
  formOptions,
}: {
  data: DashboardData;
  formOptions: TransactionFormOptions;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<RecentTransactionItem | null>(
    null
  );

  const groupedTransactions = groupTransactionsByDay(data.recentTransactions);

  function openCreateModal() {
    setEditingTx(null);
    setModalOpen(true);
  }

  function openEditModal(tx: RecentTransactionItem) {
    setEditingTx(tx);
    setModalOpen(true);
  }

  return (
    <div className="space-y-8 md:space-y-10">
      {/* Header 1 baris */}
      <div className="hidden items-end justify-between gap-4 md:flex">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-slate-900">
            Beranda
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">{data.periodLabel}</p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800"
        >
          <Plus className="size-4" strokeWidth={1.75} />
          <span>Catat transaksi</span>
        </button>
      </div>

      {/* Jangkar Visual Utama: Total Saldo Terbuka */}
      <section aria-label="Ringkasan saldo" className="space-y-6">
        <div>
          <p className="text-xs font-medium tracking-[0.02em] text-slate-600">
            Total saldo bersih
          </p>
          <p className="mt-1.5 font-mono text-[clamp(1.875rem,4vw,2.5rem)] leading-[1.1] font-medium tracking-[-0.03em] tabular-nums text-slate-900">
            {formatRupiah(data.totalBalance)}
          </p>
        </div>

        {/* Strip Metrik Horizontal (Anti-Card-Soup) */}
        <div className="grid grid-cols-1 divide-y divide-slate-200 border-y border-slate-200 md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="py-4 md:pr-6">
            <p className="text-xs font-medium text-slate-600">
              Pemasukan bulan ini
            </p>
            <p className="mt-1 font-mono text-xl leading-[1.2] font-medium tracking-[-0.02em] tabular-nums text-emerald-700">
              {data.monthlyIncome > 0
                ? `+${formatRupiah(data.monthlyIncome)}`
                : formatRupiah(0)}
            </p>
          </div>

          <div className="py-4 md:px-6">
            <p className="text-xs font-medium text-slate-600">
              Pengeluaran bulan ini
            </p>
            <p className="mt-1 font-mono text-xl leading-[1.2] font-medium tracking-[-0.02em] tabular-nums text-rose-700">
              {data.monthlyExpense > 0
                ? `-${formatRupiah(data.monthlyExpense)}`
                : formatRupiah(0)}
            </p>
          </div>

          <div className="py-4 md:pl-6">
            <p className="text-xs font-medium text-slate-600">Arus bersih</p>
            <p
              className={cn(
                "mt-1 font-mono text-xl leading-[1.2] font-medium tracking-[-0.02em] tabular-nums",
                data.monthlyNet > 0
                  ? "text-emerald-700"
                  : data.monthlyNet < 0
                    ? "text-rose-700"
                    : "text-slate-900"
              )}
            >
              {data.monthlyNet > 0
                ? `+${formatRupiah(data.monthlyNet)}`
                : formatRupiah(data.monthlyNet)}
            </p>
          </div>
        </div>
      </section>

      {/* Grid Asimetris 8/4 */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Kolom Utama: Transaksi Terbaru */}
        <section aria-labelledby="heading-transaksi" className="lg:col-span-8">
          <div className="mb-3 flex items-center justify-between">
            <h2
              id="heading-transaksi"
              className="text-sm font-semibold tracking-[-0.01em] text-slate-900"
            >
              Transaksi terbaru
            </h2>
            <Link
              href="/riwayat"
              className="text-xs font-medium text-slate-600 transition-colors hover:text-slate-900"
            >
              Lihat semua
            </Link>
          </div>

          {groupedTransactions.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-white/50 p-10 text-center">
              <p className="text-sm font-medium text-slate-900">
                Belum ada transaksi di bulan ini
              </p>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
                Catat uang masuk, pengeluaran harian, atau transfer antar dompet
                Anda sekarang.
              </p>
              <div className="mt-5">
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800"
                >
                  <Plus className="size-4" strokeWidth={1.75} />
                  <span>Catat transaksi</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              {groupedTransactions.map((group, groupIndex) => (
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
                            className="flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-slate-50 md:h-[52px]"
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
          )}
        </section>

        {/* Rail Samping: Daftar Dompet & Perhatian Anggaran */}
        <div className="space-y-8 lg:col-span-4">
          <section aria-labelledby="heading-dompet">
            <div className="mb-3 flex items-center justify-between">
              <h2
                id="heading-dompet"
                className="text-sm font-semibold tracking-[-0.01em] text-slate-900"
              >
                Dompet
              </h2>
              <Link
                href="/dompet"
                className="text-xs font-medium text-slate-600 transition-colors hover:text-slate-900"
              >
                Kelola
              </Link>
            </div>

            {data.wallets.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white/50 p-8 text-center">
                <p className="text-sm font-medium text-slate-900">
                  Belum ada dompet
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Tambahkan dompet tunai, rekening bank, atau e-wallet untuk
                  mulai mencatat saldo.
                </p>
                <div className="mt-4">
                  <Link
                    href="/dompet"
                    className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 transition-colors hover:border-slate-300 hover:bg-slate-50"
                  >
                    <Plus className="size-3.5" strokeWidth={1.75} />
                    <span>Tambah dompet</span>
                  </Link>
                </div>
              </div>
            ) : (
              <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                {data.wallets.map((wallet) => (
                  <li
                    key={wallet.id}
                    className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <WalletTypeIcon type={wallet.type} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {wallet.name}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {wallet.institution
                            ? `${WALLET_TYPE_LABEL[wallet.type]} · ${wallet.institution}`
                            : WALLET_TYPE_LABEL[wallet.type]}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-right font-mono text-sm font-medium tracking-[-0.02em] tabular-nums text-slate-900">
                      {formatRupiah(wallet.balance)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Ringkasan Singkat Anggaran Mendekati / Melewati Batas (hanya tampil jika ada) */}
          {data.budgetAlerts.length > 0 ? (
            <section aria-labelledby="heading-anggaran-alert">
              <div className="mb-3 flex items-center justify-between">
                <h2
                  id="heading-anggaran-alert"
                  className="text-sm font-semibold tracking-[-0.01em] text-slate-900"
                >
                  Perhatian anggaran
                </h2>
                <Link
                  href="/anggaran"
                  className="text-xs font-medium text-slate-600 transition-colors hover:text-slate-900"
                >
                  Lihat semua
                </Link>
              </div>

              <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                {data.budgetAlerts.map((item) => (
                  <li key={item.id} className="space-y-2 px-4 py-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-slate-900">
                        {item.categoryName}
                      </span>
                      <span
                        className={cn(
                          "shrink-0 font-mono text-xs font-medium tabular-nums",
                          item.status === "exceeded"
                            ? "text-rose-700"
                            : "text-amber-700"
                        )}
                      >
                        {item.percentage}%
                      </span>
                    </div>

                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={cn(
                          "h-full rounded-full",
                          item.status === "exceeded"
                            ? "bg-rose-700"
                            : "bg-amber-700"
                        )}
                        style={{ width: `${Math.min(item.percentage, 100)}%` }}
                      />
                    </div>

                    <p className="font-mono text-xs tabular-nums text-slate-500">
                      {formatRupiah(item.spentAmount)} /{" "}
                      {formatRupiah(item.limitAmount)}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>

      {/* Modal Tambah / Edit Transaksi */}
      <TransactionFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
        options={formOptions}
        editingTransaction={editingTx}
      />
    </div>
  );
}
