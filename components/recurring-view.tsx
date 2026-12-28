"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  RecurrenceFrequency,
  TransactionType,
} from "@/app/generated/prisma/enums";
import type { RecurringOverview, RecurringRuleItem } from "@/lib/recurring";
import type { TransactionFormOptions } from "@/lib/transactions";
import {
  formatNumericInput,
  formatSignedRupiah,
  parseNumericInput,
} from "@/lib/money";
import { formatJakartaDate, getJakartaDateKey } from "@/lib/date";
import { cn } from "@/lib/utils";
import {
  createRecurringRuleAction,
  deleteRecurringRuleAction,
  runRecurringRuleNowAction,
  toggleRecurringRuleAction,
  updateRecurringRuleAction,
} from "@/app/actions/recurring";

const TYPE_TABS: Array<{ type: TransactionType; label: string }> = [
  { type: "EXPENSE", label: "Keluar" },
  { type: "INCOME", label: "Masuk" },
  { type: "TRANSFER", label: "Transfer" },
];

const FREQUENCY_OPTIONS: Array<{
  value: RecurrenceFrequency;
  label: string;
  unit: string;
}> = [
  { value: "DAILY", label: "Harian", unit: "hari" },
  { value: "WEEKLY", label: "Mingguan", unit: "minggu" },
  { value: "MONTHLY", label: "Bulanan", unit: "bulan" },
  { value: "YEARLY", label: "Tahunan", unit: "tahun" },
];

type StatusFilter = "ACTIVE" | "PAUSED" | "ALL";

function formatFrequencyLabel(
  frequency: RecurrenceFrequency,
  interval: number
): string {
  const unit =
    FREQUENCY_OPTIONS.find((f) => f.value === frequency)?.unit ?? "bulan";
  if (interval <= 1) {
    return `Setiap ${unit}`;
  }
  return `Setiap ${interval} ${unit}`;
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

interface RecurringFormBodyProps {
  open: boolean;
  options: TransactionFormOptions;
  editingRule: RecurringRuleItem | null;
  onClose: () => void;
}

function RecurringFormBody({
  open,
  options,
  editingRule,
  onClose,
}: RecurringFormBodyProps) {
  const firstWalletId = options.wallets[0]?.id ?? "";
  const secondWalletId = options.wallets[1]?.id ?? "";
  const defaultExpenseCategory =
    options.categories.find((c) => c.type === "EXPENSE")?.id ?? "";

  const [title, setTitle] = useState(editingRule?.title ?? "");
  const [type, setType] = useState<TransactionType>(
    editingRule?.type ?? "EXPENSE"
  );
  const [amountDisplay, setAmountDisplay] = useState(
    editingRule ? formatNumericInput(String(editingRule.amount)) : ""
  );
  const [adminFeeDisplay, setAdminFeeDisplay] = useState(
    editingRule && editingRule.adminFee > 0
      ? formatNumericInput(String(editingRule.adminFee))
      : ""
  );
  const [walletId, setWalletId] = useState(
    editingRule?.walletId ?? firstWalletId
  );
  const [destinationWalletId, setDestinationWalletId] = useState(
    editingRule?.destinationWalletId ?? secondWalletId
  );
  const [categoryId, setCategoryId] = useState(
    editingRule?.categoryId ?? defaultExpenseCategory
  );
  const [frequency, setFrequency] = useState<RecurrenceFrequency>(
    editingRule?.frequency ?? "MONTHLY"
  );
  const [interval, setInterval] = useState(String(editingRule?.interval ?? 1));
  const [startDate, setStartDate] = useState(
    editingRule?.startDateKey ?? getJakartaDateKey(new Date())
  );
  const [endDate, setEndDate] = useState(editingRule?.endDateKey ?? "");
  const [note, setNote] = useState(editingRule?.note ?? "");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, startSubmit] = useTransition();

  const filteredCategories = options.categories.filter((c) =>
    type === "INCOME" ? c.type === "INCOME" : c.type === "EXPENSE"
  );
  const canTransfer = options.wallets.length >= 2;

  function handleTypeChange(nextType: TransactionType) {
    setType(nextType);
    setFormError(null);

    if (nextType === "TRANSFER") {
      if (!destinationWalletId || destinationWalletId === walletId) {
        const alt = options.wallets.find((w) => w.id !== walletId);
        setDestinationWalletId(alt?.id ?? "");
      }
    } else {
      const matchingCats = options.categories.filter((c) =>
        nextType === "INCOME" ? c.type === "INCOME" : c.type === "EXPENSE"
      );
      if (!matchingCats.some((c) => c.id === categoryId)) {
        setCategoryId(matchingCats[0]?.id ?? "");
      }
    }
  }

  function handleSourceWalletChange(nextWalletId: string) {
    setWalletId(nextWalletId);
    if (type === "TRANSFER" && destinationWalletId === nextWalletId) {
      const alt = options.wallets.find((w) => w.id !== nextWalletId);
      setDestinationWalletId(alt?.id ?? "");
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError("Nama jadwal wajib diisi.");
      return;
    }

    const parsedAmount = parseNumericInput(amountDisplay);
    if (parsedAmount <= 0) {
      setFormError("Nominal wajib lebih dari Rp 0.");
      return;
    }

    const parsedInterval = Number.parseInt(interval, 10);
    if (!Number.isFinite(parsedInterval) || parsedInterval < 1) {
      setFormError("Interval minimal 1.");
      return;
    }

    const payload = {
      title: trimmedTitle,
      type,
      amount: parsedAmount,
      adminFee: type === "TRANSFER" ? parseNumericInput(adminFeeDisplay) : 0,
      walletId,
      destinationWalletId: type === "TRANSFER" ? destinationWalletId : "",
      categoryId: type === "TRANSFER" ? "" : categoryId,
      frequency,
      interval: parsedInterval,
      startDate,
      endDate: endDate || "",
      note: note.trim(),
    };

    startSubmit(async () => {
      const result = editingRule
        ? await updateRecurringRuleAction(editingRule.id, payload)
        : await createRecurringRuleAction(payload);

      if (!result.ok) {
        setFormError(result.error ?? "Gagal menyimpan jadwal berulang.");
        return;
      }

      toast.success(
        editingRule
          ? "Jadwal berulang berhasil diperbarui."
          : "Jadwal berulang berhasil dibuat."
      );
      onClose();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Tipe */}
      <div className="grid grid-cols-3 gap-1 rounded-md bg-slate-100 p-1">
        {TYPE_TABS.map((tab) => {
          const active = type === tab.type;
          return (
            <button
              key={tab.type}
              type="button"
              tabIndex={open ? 0 : -1}
              onClick={() => handleTypeChange(tab.type)}
              className={cn(
                "h-9 cursor-pointer rounded-[4px] text-xs font-medium transition-colors",
                active
                  ? "border border-slate-200/80 bg-white text-slate-900"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Nama Jadwal */}
      <div>
        <label
          htmlFor="rec-title"
          className="mb-1.5 block text-xs font-medium text-slate-700"
        >
          Nama jadwal
        </label>
        <input
          id="rec-title"
          type="text"
          tabIndex={open ? 0 : -1}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Contoh: Gaji bulanan, Uang kos, Internet"
          maxLength={80}
          required
          className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 md:h-10"
        />
      </div>

      {/* Nominal */}
      <div>
        <label
          htmlFor="rec-amount"
          className="mb-1 block text-xs font-medium text-slate-700"
        >
          Nominal
        </label>
        <div className="flex items-baseline gap-2 border-b border-slate-300 pb-2 focus-within:border-slate-900">
          <span className="font-mono text-xl text-slate-400">Rp</span>
          <input
            id="rec-amount"
            type="text"
            inputMode="numeric"
            tabIndex={open ? 0 : -1}
            value={amountDisplay}
            onChange={(e) =>
              setAmountDisplay(formatNumericInput(e.target.value))
            }
            placeholder="0"
            required
            className="w-full bg-transparent font-mono text-3xl font-medium tracking-[-0.02em] tabular-nums text-slate-900 placeholder:text-slate-300 focus:outline-none"
          />
        </div>
      </div>

      {type === "TRANSFER" && !canTransfer ? (
        <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs leading-relaxed text-slate-600">
          Anda perlu minimal 2 dompet aktif untuk membuat jadwal transfer.{" "}
          <Link
            href="/dompet"
            onClick={onClose}
            className="font-medium text-slate-900 underline underline-offset-2"
          >
            Tambah dompet
          </Link>
        </div>
      ) : (
        <>
          {/* Dompet & Kategori / Dompet Tujuan */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="rec-wallet"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                {type === "TRANSFER" ? "Dari dompet" : "Dompet"}
              </label>
              <select
                id="rec-wallet"
                tabIndex={open ? 0 : -1}
                value={walletId}
                onChange={(e) => handleSourceWalletChange(e.target.value)}
                required
                className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 md:h-10"
              >
                {options.wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            {type === "TRANSFER" ? (
              <div>
                <label
                  htmlFor="rec-dest-wallet"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Ke dompet
                </label>
                <select
                  id="rec-dest-wallet"
                  tabIndex={open ? 0 : -1}
                  value={destinationWalletId}
                  onChange={(e) => setDestinationWalletId(e.target.value)}
                  required
                  className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 md:h-10"
                >
                  {options.wallets
                    .filter((w) => w.id !== walletId)
                    .map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                </select>
              </div>
            ) : (
              <div>
                <label
                  htmlFor="rec-category"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Kategori
                </label>
                <select
                  id="rec-category"
                  tabIndex={open ? 0 : -1}
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  required
                  className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 md:h-10"
                >
                  {filteredCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Biaya Admin (Transfer) */}
          {type === "TRANSFER" ? (
            <div>
              <label
                htmlFor="rec-admin-fee"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Biaya admin (opsional)
              </label>
              <div className="flex h-11 items-center rounded-md border border-slate-200 bg-white px-3 focus-within:border-slate-900 focus-within:ring-1 focus-within:ring-slate-900 md:h-10">
                <span className="mr-2 font-mono text-sm text-slate-400">
                  Rp
                </span>
                <input
                  id="rec-admin-fee"
                  type="text"
                  inputMode="numeric"
                  tabIndex={open ? 0 : -1}
                  value={adminFeeDisplay}
                  onChange={(e) =>
                    setAdminFeeDisplay(formatNumericInput(e.target.value))
                  }
                  placeholder="0"
                  className="w-full bg-transparent font-mono text-sm font-medium tabular-nums text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
            </div>
          ) : null}

          {/* Frekuensi & Interval */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="rec-frequency"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Frekuensi
              </label>
              <select
                id="rec-frequency"
                tabIndex={open ? 0 : -1}
                value={frequency}
                onChange={(e) =>
                  setFrequency(e.target.value as RecurrenceFrequency)
                }
                className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 md:h-10"
              >
                {FREQUENCY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="rec-interval"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Setiap (interval)
              </label>
              <input
                id="rec-interval"
                type="number"
                min={1}
                max={365}
                tabIndex={open ? 0 : -1}
                value={interval}
                onChange={(e) => setInterval(e.target.value)}
                required
                className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 md:h-10"
              />
            </div>
          </div>

          {/* Tanggal Mulai & Berakhir */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="rec-start-date"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Tanggal mulai
              </label>
              <input
                id="rec-start-date"
                type="date"
                tabIndex={open ? 0 : -1}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 md:h-10"
              />
            </div>

            <div>
              <label
                htmlFor="rec-end-date"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Berakhir (opsional)
              </label>
              <input
                id="rec-end-date"
                type="date"
                tabIndex={open ? 0 : -1}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 md:h-10"
              />
            </div>
          </div>

          {/* Catatan */}
          <div>
            <label
              htmlFor="rec-note"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Catatan tambahan (opsional)
            </label>
            <input
              id="rec-note"
              type="text"
              tabIndex={open ? 0 : -1}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Keterangan singkat"
              maxLength={200}
              className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 md:h-10"
            />
          </div>
        </>
      )}

      {formError ? (
        <p
          role="alert"
          className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
        >
          {formError}
        </p>
      ) : null}

      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          tabIndex={open ? 0 : -1}
          disabled={isSubmitting}
          onClick={onClose}
          className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Batal
        </button>
        <button
          type="submit"
          tabIndex={open ? 0 : -1}
          disabled={isSubmitting || (type === "TRANSFER" && !canTransfer)}
          className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting
            ? "Menyimpan..."
            : editingRule
              ? "Simpan perubahan"
              : "Simpan jadwal"}
        </button>
      </div>
    </form>
  );
}

export function RecurringView({
  overview,
  options,
}: {
  overview: RecurringOverview;
  options: TransactionFormOptions;
}) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ACTIVE");
  const [formOpen, setFormOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<RecurringRuleItem | null>(
    null
  );
  const [deleteTarget, setDeleteTarget] = useState<RecurringRuleItem | null>(
    null
  );
  const [isMutating, startMutate] = useTransition();

  useEffect(() => {
    if (!formOpen && !deleteTarget) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (formOpen) setFormOpen(false);
      if (deleteTarget && !isMutating) setDeleteTarget(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [formOpen, deleteTarget, isMutating]);

  function handleToggle(rule: RecurringRuleItem) {
    startMutate(async () => {
      const nextState = !rule.isActive;
      const result = await toggleRecurringRuleAction(rule.id, nextState);
      if (!result.ok) {
        toast.error(result.error ?? "Gagal mengubah status jadwal.");
        return;
      }
      toast.success(
        nextState
          ? `Jadwal "${rule.title}" diaktifkan.`
          : `Jadwal "${rule.title}" dijeda.`
      );
    });
  }

  function handleRunNow(rule: RecurringRuleItem) {
    startMutate(async () => {
      const result = await runRecurringRuleNowAction(rule.id);
      if (!result.ok) {
        toast.error(result.error ?? "Gagal menjalankan jadwal.");
        return;
      }
      toast.success(
        `Transaksi "${rule.title}" berhasil dicatat dan jadwal berikutnya dimajukan.`
      );
    });
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;

    startMutate(async () => {
      const result = await deleteRecurringRuleAction(target.id);
      if (!result.ok) {
        toast.error(result.error ?? "Gagal menghapus jadwal.");
        return;
      }
      toast.success(`Jadwal "${target.title}" dihapus.`);
      setDeleteTarget(null);
    });
  }

  const filteredItems = overview.items.filter((item) => {
    if (statusFilter === "ACTIVE") return item.isActive;
    if (statusFilter === "PAUSED") return !item.isActive;
    return true;
  });

  const hasWallets = options.wallets.length > 0;
  const formResetKey = formOpen ? (editingRule?.id ?? "new") : "closed";

  return (
    <div className="space-y-8 md:space-y-10">
      {/* Header 1 baris */}
      <div className="flex items-end justify-between gap-4">
        <div className="hidden md:block">
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-slate-900">
            Transaksi Berulang
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            {overview.activeCount} jadwal aktif · {overview.pausedCount} dijeda
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingRule(null);
            setFormOpen(true);
          }}
          className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-md bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 md:h-10 md:w-auto"
        >
          <Plus className="size-4" strokeWidth={1.75} />
          <span>Buat jadwal</span>
        </button>
      </div>

      {/* Strip Ringkasan Horizontal */}
      <section
        aria-label="Ringkasan jadwal berulang"
        className="grid grid-cols-1 divide-y divide-slate-200 border-y border-slate-200 md:grid-cols-3 md:divide-x md:divide-y-0"
      >
        <div className="py-4 md:pr-6">
          <p className="text-xs font-medium text-slate-600">Jadwal aktif</p>
          <p className="mt-1 font-mono text-xl leading-[1.2] font-medium tracking-[-0.02em] tabular-nums text-slate-900">
            {overview.activeCount}
          </p>
        </div>

        <div className="py-4 md:px-6">
          <p className="text-xs font-medium text-slate-600">Dijeda / selesai</p>
          <p className="mt-1 font-mono text-xl leading-[1.2] font-medium tracking-[-0.02em] tabular-nums text-slate-600">
            {overview.pausedCount}
          </p>
        </div>

        <div className="py-4 md:pl-6">
          <p className="text-xs font-medium text-slate-600">
            Jatuh tempo hari ini
          </p>
          <p
            className={cn(
              "mt-1 font-mono text-xl leading-[1.2] font-medium tracking-[-0.02em] tabular-nums",
              overview.dueCount > 0 ? "text-amber-700" : "text-slate-900"
            )}
          >
            {overview.dueCount}
          </p>
        </div>
      </section>

      {/* Filter Status */}
      <div className="inline-flex w-fit items-center gap-1 rounded-md border border-slate-200 bg-white p-1">
        {(
          [
            { value: "ACTIVE", label: `Aktif (${overview.activeCount})` },
            { value: "PAUSED", label: `Dijeda (${overview.pausedCount})` },
            { value: "ALL", label: `Semua (${overview.items.length})` },
          ] as const
        ).map((tab) => {
          const active = statusFilter === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={cn(
                "h-8 cursor-pointer rounded-[4px] px-3 text-xs font-medium transition-colors",
                active
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Daftar Jadwal */}
      {filteredItems.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white/50 p-10 text-center">
          <p className="text-sm font-medium text-slate-900">
            Belum ada jadwal transaksi berulang
            {statusFilter === "ACTIVE"
              ? " aktif"
              : statusFilter === "PAUSED"
                ? " yang dijeda"
                : ""}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
            Otomatiskan pencatatan rutin seperti gaji bulanan, uang kos, atau
            tagihan internet agar langsung masuk ke Riwayat sesuai jadwal.
          </p>
          {statusFilter !== "PAUSED" ? (
            <div className="mt-5">
              <button
                type="button"
                onClick={() => {
                  setEditingRule(null);
                  setFormOpen(true);
                }}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800"
              >
                <Plus className="size-4" strokeWidth={1.75} />
                <span>Buat jadwal pertama</span>
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {filteredItems.map((rule) => {
            const walletDesc =
              rule.type === "TRANSFER"
                ? `${rule.walletName} → ${rule.destinationWalletName ?? "Dompet"}`
                : `${rule.categoryName ?? "Tanpa kategori"} · ${rule.walletName}`;

            return (
              <li
                key={rule.id}
                className="flex flex-col justify-between gap-4 px-4 py-4 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:px-5"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="mt-0.5">
                    <TransactionIcon type={rule.type} />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {rule.title}
                      </p>
                      {!rule.isActive ? (
                        <span className="rounded-[4px] border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                          Nonaktif
                        </span>
                      ) : rule.isDue ? (
                        <span className="text-[11px] font-medium text-amber-700">
                          Jatuh tempo
                        </span>
                      ) : null}
                    </div>

                    <p className="truncate text-xs text-slate-500">
                      {formatFrequencyLabel(rule.frequency, rule.interval)} ·{" "}
                      {walletDesc}
                    </p>

                    <p className="text-xs text-slate-500">
                      Jadwal berikutnya:{" "}
                      <span className="font-mono tabular-nums text-slate-700">
                        {formatJakartaDate(rule.nextRunDate)}
                      </span>
                      {rule.endDate
                        ? ` · Berakhir ${formatJakartaDate(rule.endDate)}`
                        : ""}
                      {rule.executedCount > 0
                        ? ` · ${rule.executedCount}× tercatat`
                        : ""}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <span
                    className={cn(
                      "shrink-0 text-right font-mono text-sm font-medium tracking-[-0.02em] tabular-nums",
                      rule.type === "INCOME"
                        ? "text-emerald-700"
                        : rule.type === "EXPENSE"
                          ? "text-rose-700"
                          : "text-slate-600"
                    )}
                  >
                    {formatSignedRupiah(rule.amount, rule.type)}
                  </span>

                  <div className="flex items-center gap-1 border-l border-slate-200 pl-2 sm:pl-3">
                    {rule.isActive ? (
                      <button
                        type="button"
                        disabled={isMutating}
                        onClick={() => handleRunNow(rule)}
                        title="Jalankan sekarang"
                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <Play className="size-3" strokeWidth={1.75} />
                        <span className="hidden md:inline">Jalankan</span>
                      </button>
                    ) : null}

                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => handleToggle(rule)}
                      aria-label={
                        rule.isActive
                          ? `Jeda ${rule.title}`
                          : `Aktifkan ${rule.title}`
                      }
                      title={rule.isActive ? "Jeda jadwal" : "Aktifkan jadwal"}
                      className="flex size-8 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {rule.isActive ? (
                        <Pause className="size-3.5" strokeWidth={1.5} />
                      ) : (
                        <Play className="size-3.5" strokeWidth={1.5} />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingRule(rule);
                        setFormOpen(true);
                      }}
                      aria-label={`Ubah jadwal ${rule.title}`}
                      title="Ubah jadwal"
                      className="flex size-8 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                    >
                      <Pencil className="size-3.5" strokeWidth={1.5} />
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(rule)}
                      aria-label={`Hapus jadwal ${rule.title}`}
                      title="Hapus jadwal"
                      className="flex size-8 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="size-3.5" strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Modal Tambah / Edit Jadwal */}
      <div
        aria-hidden={!formOpen}
        className={cn(
          "fixed inset-0 z-50 flex items-end justify-center transition-opacity duration-200 ease-out md:items-center md:px-4",
          formOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        )}
      >
        <div
          aria-hidden="true"
          onClick={() => setFormOpen(false)}
          className="fixed inset-0 bg-slate-900/20"
        />
        <div
          role="dialog"
          aria-modal={formOpen}
          aria-labelledby="rec-modal-title"
          className={cn(
            "relative z-10 max-h-[90dvh] w-full overflow-y-auto rounded-t-xl border-t border-slate-200 bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] transition-transform duration-200 ease-out md:max-w-md md:rounded-lg md:border md:p-6",
            formOpen
              ? "translate-y-0 md:scale-100"
              : "translate-y-full md:translate-y-0 md:scale-[0.98]"
          )}
        >
          <div className="flex items-center justify-between pb-4">
            <h2
              id="rec-modal-title"
              className="text-base font-semibold tracking-[-0.01em] text-slate-900"
            >
              {editingRule ? "Ubah jadwal berulang" : "Buat jadwal berulang"}
            </h2>
            <button
              type="button"
              tabIndex={formOpen ? 0 : -1}
              onClick={() => setFormOpen(false)}
              aria-label="Tutup form"
              className="flex size-9 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="size-4" strokeWidth={1.5} />
            </button>
          </div>

          {!hasWallets ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/50 p-6 text-center">
              <div className="mx-auto flex size-10 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500">
                <Wallet className="size-5" strokeWidth={1.5} />
              </div>
              <p className="mt-3 text-sm font-medium text-slate-900">
                Buat dompet pertama dulu
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Tambahkan minimal satu dompet sebelum membuat jadwal transaksi
                berulang.
              </p>
              <div className="mt-5 flex justify-center gap-2">
                <button
                  type="button"
                  tabIndex={formOpen ? 0 : -1}
                  onClick={() => setFormOpen(false)}
                  className="inline-flex h-10 cursor-pointer items-center rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Tutup
                </button>
                <Link
                  href="/dompet"
                  tabIndex={formOpen ? 0 : -1}
                  onClick={() => setFormOpen(false)}
                  className="inline-flex h-10 items-center rounded-md bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800"
                >
                  Ke halaman Dompet
                </Link>
              </div>
            </div>
          ) : (
            <RecurringFormBody
              key={formResetKey}
              open={formOpen}
              options={options}
              editingRule={editingRule}
              onClose={() => setFormOpen(false)}
            />
          )}
        </div>
      </div>

      {/* Dialog Konfirmasi Hapus Jadwal */}
      <div
        aria-hidden={!deleteTarget}
        className={cn(
          "fixed inset-0 z-50 flex items-center justify-center px-4 transition-opacity duration-150 ease-out",
          deleteTarget
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        )}
      >
        <div
          aria-hidden="true"
          onClick={() => {
            if (!isMutating) setDeleteTarget(null);
          }}
          className="fixed inset-0 bg-slate-900/20"
        />
        <div
          role="alertdialog"
          aria-modal={Boolean(deleteTarget)}
          aria-labelledby="delete-rec-title"
          aria-describedby="delete-rec-desc"
          className={cn(
            "relative z-10 w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 transition-transform duration-150 ease-out",
            deleteTarget ? "scale-100" : "scale-[0.98]"
          )}
        >
          <h2
            id="delete-rec-title"
            className="text-base font-semibold tracking-[-0.01em] text-slate-900"
          >
            Hapus jadwal &ldquo;{deleteTarget?.title}&rdquo;?
          </h2>
          <p
            id="delete-rec-desc"
            className="mt-2 text-sm leading-relaxed text-slate-600"
          >
            Jadwal pengulangan ini akan dihapus. Transaksi yang sebelumnya sudah
            tercatat di Riwayat tetap aman dan tidak ikut terhapus.
          </p>

          <div className="mt-6 flex items-center justify-end gap-2">
            <button
              type="button"
              tabIndex={deleteTarget ? 0 : -1}
              disabled={isMutating}
              onClick={() => setDeleteTarget(null)}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Batal
            </button>
            <button
              type="button"
              tabIndex={deleteTarget ? 0 : -1}
              disabled={isMutating}
              onClick={handleConfirmDelete}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md bg-rose-700 px-4 text-sm font-medium text-white transition-colors hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isMutating ? "Menghapus..." : "Ya, hapus"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
