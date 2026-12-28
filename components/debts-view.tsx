"use client";

import { useEffect, useState, useTransition } from "react";
import {
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { DebtStatus, DebtType } from "@/app/generated/prisma/enums";
import type { DebtItem, DebtPaymentItem, DebtsOverview } from "@/lib/debts";
import type { SelectWalletOption } from "@/lib/transactions";
import {
  formatNumericInput,
  formatRupiah,
  parseNumericInput,
} from "@/lib/money";
import { formatJakartaDate, getJakartaDateKey } from "@/lib/date";
import { cn } from "@/lib/utils";
import {
  addDebtPaymentAction,
  createDebtAction,
  deleteDebtAction,
  deleteDebtPaymentAction,
  updateDebtAction,
} from "@/app/actions/debt";

const DEBT_TYPE_TABS: Array<{ type: DebtType; label: string }> = [
  { type: "PAYABLE", label: "Utang Saya" },
  { type: "RECEIVABLE", label: "Piutang" },
];

type StatusFilter = "ACTIVE" | "SETTLED" | "ALL";

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: "ACTIVE", label: "Aktif" },
  { value: "SETTLED", label: "Lunas" },
  { value: "ALL", label: "Semua" },
];

interface DebtFormBodyProps {
  open: boolean;
  defaultType: DebtType;
  wallets: SelectWalletOption[];
  editingDebt: DebtItem | null;
  onClose: () => void;
}

function DebtFormBody({
  open,
  defaultType,
  wallets,
  editingDebt,
  onClose,
}: DebtFormBodyProps) {
  const [type, setType] = useState<DebtType>(editingDebt?.type ?? defaultType);
  const [counterpartyName, setCounterpartyName] = useState(
    editingDebt?.counterpartyName ?? ""
  );
  const [amountDisplay, setAmountDisplay] = useState(
    editingDebt ? formatNumericInput(String(editingDebt.principalAmount)) : ""
  );
  const [dueDate, setDueDate] = useState(editingDebt?.dueDateKey ?? "");
  const [note, setNote] = useState(editingDebt?.note ?? "");
  const [recordWalletMutation, setRecordWalletMutation] = useState(false);
  const [initialWalletId, setInitialWalletId] = useState(wallets[0]?.id ?? "");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, startSubmit] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const trimmedName = counterpartyName.trim();
    if (!trimmedName) {
      setFormError("Nama pihak / orang wajib diisi.");
      return;
    }

    const parsedAmount = parseNumericInput(amountDisplay);
    if (parsedAmount <= 0) {
      setFormError("Nominal pokok wajib lebih dari Rp 0.");
      return;
    }

    if (!editingDebt && recordWalletMutation && !initialWalletId) {
      setFormError("Pilih dompet untuk mencatat mutasi saldo.");
      return;
    }

    startSubmit(async () => {
      const result = editingDebt
        ? await updateDebtAction(editingDebt.id, {
            counterpartyName: trimmedName,
            principalAmount: parsedAmount,
            dueDate: dueDate || "",
            note: note.trim(),
          })
        : await createDebtAction({
            type,
            counterpartyName: trimmedName,
            principalAmount: parsedAmount,
            dueDate: dueDate || "",
            note: note.trim(),
            recordWalletMutation,
            initialWalletId: recordWalletMutation ? initialWalletId : "",
          });

      if (!result.ok) {
        setFormError(result.error ?? "Gagal menyimpan catatan.");
        return;
      }

      toast.success(
        editingDebt
          ? "Catatan berhasil diperbarui."
          : type === "PAYABLE"
            ? "Catatan utang berhasil ditambahkan."
            : "Catatan piutang berhasil ditambahkan."
      );
      onClose();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Jenis (dikunci saat edit) */}
      {!editingDebt ? (
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700">
            Jenis catatan
          </label>
          <div className="grid grid-cols-2 gap-1 rounded-md bg-slate-100 p-1">
            {DEBT_TYPE_TABS.map((tab) => {
              const active = type === tab.type;
              return (
                <button
                  key={tab.type}
                  type="button"
                  tabIndex={open ? 0 : -1}
                  onClick={() => setType(tab.type)}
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
        </div>
      ) : null}

      {/* Nominal Pokok */}
      <div>
        <label
          htmlFor="debt-amount"
          className="mb-1 block text-xs font-medium text-slate-700"
        >
          Nominal pokok
        </label>
        <div className="flex items-baseline gap-2 border-b border-slate-300 pb-2 focus-within:border-slate-900">
          <span className="font-mono text-xl text-slate-400">Rp</span>
          <input
            id="debt-amount"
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

      {/* Nama Pihak */}
      <div>
        <label
          htmlFor="debt-counterparty"
          className="mb-1.5 block text-xs font-medium text-slate-700"
        >
          {type === "PAYABLE" ? "Berutang kepada" : "Dipinjam oleh"}
        </label>
        <input
          id="debt-counterparty"
          type="text"
          tabIndex={open ? 0 : -1}
          value={counterpartyName}
          onChange={(e) => setCounterpartyName(e.target.value)}
          placeholder="Nama orang atau pihak"
          maxLength={80}
          required
          className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 md:h-10"
        />
      </div>

      {/* Jatuh Tempo & Catatan */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="debt-due-date"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Jatuh tempo (opsional)
          </label>
          <input
            id="debt-due-date"
            type="date"
            tabIndex={open ? 0 : -1}
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 md:h-10"
          />
        </div>

        <div>
          <label
            htmlFor="debt-note"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Catatan (opsional)
          </label>
          <input
            id="debt-note"
            type="text"
            tabIndex={open ? 0 : -1}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Keperluan singkat"
            maxLength={200}
            className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 md:h-10"
          />
        </div>
      </div>

      {/* Opsi Mutasi Saldo Dompet (saat buat baru & ada dompet) */}
      {!editingDebt && wallets.length > 0 ? (
        <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50/70 p-3.5">
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              tabIndex={open ? 0 : -1}
              checked={recordWalletMutation}
              onChange={(e) => setRecordWalletMutation(e.target.checked)}
              className="mt-0.5 size-4 rounded border-slate-300 accent-slate-900"
            />
            <span className="text-xs leading-relaxed text-slate-700">
              <span className="font-medium text-slate-900">
                Catat sebagai mutasi saldo dompet
              </span>
              <span className="block text-slate-500">
                {type === "PAYABLE"
                  ? "Menambah saldo dompet terpilih. Tidak dihitung sebagai pemasukan rutin."
                  : "Mengurangi saldo dompet terpilih. Tidak dihitung sebagai pengeluaran rutin."}
              </span>
            </span>
          </label>

          {recordWalletMutation ? (
            <div>
              <label
                htmlFor="debt-initial-wallet"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Pilih dompet
              </label>
              <select
                id="debt-initial-wallet"
                tabIndex={open ? 0 : -1}
                value={initialWalletId}
                onChange={(e) => setInitialWalletId(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              >
                {wallets.map((wallet) => (
                  <option key={wallet.id} value={wallet.id}>
                    {wallet.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>
      ) : null}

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
          disabled={isSubmitting}
          className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting
            ? "Menyimpan..."
            : editingDebt
              ? "Simpan perubahan"
              : "Simpan catatan"}
        </button>
      </div>
    </form>
  );
}

interface DebtPaymentFormBodyProps {
  open: boolean;
  debt: DebtItem;
  wallets: SelectWalletOption[];
  onClose: () => void;
}

function DebtPaymentFormBody({
  open,
  debt,
  wallets,
  onClose,
}: DebtPaymentFormBodyProps) {
  const [amountDisplay, setAmountDisplay] = useState("");
  const [paidAt, setPaidAt] = useState(() => getJakartaDateKey(new Date()));
  const [note, setNote] = useState("");
  const [recordWalletMutation, setRecordWalletMutation] = useState(
    wallets.length > 0
  );
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? "");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, startSubmit] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const parsedAmount = parseNumericInput(amountDisplay);
    if (parsedAmount <= 0) {
      setFormError("Nominal cicilan wajib lebih dari Rp 0.");
      return;
    }

    if (parsedAmount > debt.remainingAmount) {
      setFormError(
        `Nominal melebihi sisa tagihan (${formatRupiah(debt.remainingAmount)}).`
      );
      return;
    }

    if (recordWalletMutation && !walletId) {
      setFormError("Pilih dompet untuk mencatat mutasi saldo.");
      return;
    }

    startSubmit(async () => {
      const result = await addDebtPaymentAction({
        debtId: debt.id,
        amount: parsedAmount,
        paidAt,
        note: note.trim(),
        recordWalletMutation,
        walletId: recordWalletMutation ? walletId : "",
      });

      if (!result.ok) {
        setFormError(result.error ?? "Gagal mencatat cicilan.");
        return;
      }

      toast.success(
        parsedAmount === debt.remainingAmount
          ? `Catatan "${debt.counterpartyName}" telah lunas.`
          : "Cicilan berhasil dicatat."
      );
      onClose();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
        <div>
          <p className="font-medium text-slate-900">{debt.counterpartyName}</p>
          <p className="text-slate-500">
            Sisa{" "}
            <span className="font-mono font-medium tabular-nums text-slate-900">
              {formatRupiah(debt.remainingAmount)}
            </span>
          </p>
        </div>
        <button
          type="button"
          tabIndex={open ? 0 : -1}
          onClick={() =>
            setAmountDisplay(formatNumericInput(String(debt.remainingAmount)))
          }
          className="cursor-pointer rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
        >
          Lunasi penuh
        </button>
      </div>

      {/* Nominal Cicilan */}
      <div>
        <label
          htmlFor="payment-amount"
          className="mb-1 block text-xs font-medium text-slate-700"
        >
          Nominal pembayaran
        </label>
        <div className="flex items-baseline gap-2 border-b border-slate-300 pb-2 focus-within:border-slate-900">
          <span className="font-mono text-xl text-slate-400">Rp</span>
          <input
            id="payment-amount"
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

      {/* Tanggal & Catatan */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="payment-date"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Tanggal bayar
          </label>
          <input
            id="payment-date"
            type="date"
            tabIndex={open ? 0 : -1}
            value={paidAt}
            onChange={(e) => setPaidAt(e.target.value)}
            required
            className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 md:h-10"
          />
        </div>

        <div>
          <label
            htmlFor="payment-note"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Catatan (opsional)
          </label>
          <input
            id="payment-note"
            type="text"
            tabIndex={open ? 0 : -1}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Mis. Cicilan ke-1"
            maxLength={200}
            className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 md:h-10"
          />
        </div>
      </div>

      {/* Opsi Mutasi Saldo Dompet */}
      {wallets.length > 0 ? (
        <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50/70 p-3.5">
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              tabIndex={open ? 0 : -1}
              checked={recordWalletMutation}
              onChange={(e) => setRecordWalletMutation(e.target.checked)}
              className="mt-0.5 size-4 rounded border-slate-300 accent-slate-900"
            />
            <span className="text-xs leading-relaxed text-slate-700">
              <span className="font-medium text-slate-900">
                Catat sebagai mutasi saldo dompet
              </span>
              <span className="block text-slate-500">
                {debt.type === "PAYABLE"
                  ? "Mengurangi saldo dompet terpilih (tidak dihitung sebagai pengeluaran rutin)."
                  : "Menambah saldo dompet terpilih (tidak dihitung sebagai pemasukan rutin)."}
              </span>
            </span>
          </label>

          {recordWalletMutation ? (
            <div>
              <label
                htmlFor="payment-wallet"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Dompet
              </label>
              <select
                id="payment-wallet"
                tabIndex={open ? 0 : -1}
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              >
                {wallets.map((wallet) => (
                  <option key={wallet.id} value={wallet.id}>
                    {wallet.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>
      ) : null}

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
          disabled={isSubmitting}
          className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "Menyimpan..." : "Simpan pembayaran"}
        </button>
      </div>
    </form>
  );
}

export function DebtsView({
  overview,
  wallets,
}: {
  overview: DebtsOverview;
  wallets: SelectWalletOption[];
}) {
  const [activeTab, setActiveTab] = useState<DebtType>("PAYABLE");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ACTIVE");
  const [expandedDebtIds, setExpandedDebtIds] = useState<Record<string, boolean>>({});

  const [debtModalOpen, setDebtModalOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<DebtItem | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<DebtItem | null>(null);
  const [deleteDebtTarget, setDeleteDebtTarget] = useState<DebtItem | null>(
    null
  );
  const [deletePaymentTarget, setDeletePaymentTarget] =
    useState<DebtPaymentItem | null>(null);

  const [isMutating, startMutate] = useTransition();

  useEffect(() => {
    if (
      !debtModalOpen &&
      !paymentTarget &&
      !deleteDebtTarget &&
      !deletePaymentTarget
    ) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (debtModalOpen) setDebtModalOpen(false);
      if (paymentTarget) setPaymentTarget(null);
      if (deleteDebtTarget && !isMutating) setDeleteDebtTarget(null);
      if (deletePaymentTarget && !isMutating) setDeletePaymentTarget(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    debtModalOpen,
    paymentTarget,
    deleteDebtTarget,
    deletePaymentTarget,
    isMutating,
  ]);

  function toggleExpanded(debtId: string) {
    setExpandedDebtIds((prev) => ({ ...prev, [debtId]: !prev[debtId] }));
  }

  function handleConfirmDeleteDebt() {
    if (!deleteDebtTarget) return;
    const target = deleteDebtTarget;

    startMutate(async () => {
      const result = await deleteDebtAction(target.id);
      if (!result.ok) {
        toast.error(result.error ?? "Gagal menghapus catatan.");
        return;
      }
      toast.success(`Catatan "${target.counterpartyName}" dihapus.`);
      setDeleteDebtTarget(null);
    });
  }

  function handleConfirmDeletePayment() {
    if (!deletePaymentTarget) return;
    const target = deletePaymentTarget;

    startMutate(async () => {
      const result = await deleteDebtPaymentAction(target.id);
      if (!result.ok) {
        toast.error(result.error ?? "Gagal menghapus cicilan.");
        return;
      }
      toast.success("Cicilan berhasil dihapus.");
      setDeletePaymentTarget(null);
    });
  }

  const netPosition =
    overview.totalReceivableRemaining - overview.totalPayableRemaining;

  const filteredItems = overview.items.filter((item) => {
    if (item.type !== activeTab) return false;
    if (statusFilter === "ALL") return true;
    return item.status === (statusFilter as DebtStatus);
  });

  const debtFormResetKey = debtModalOpen
    ? `${editingDebt?.id ?? "new"}-${activeTab}`
    : "closed";

  return (
    <div className="space-y-8 md:space-y-10">
      {/* Header 1 baris */}
      <div className="flex items-end justify-between gap-4">
        <div className="hidden md:block">
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-slate-900">
            Utang &amp; Piutang
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            {overview.activePayableCount} utang aktif ·{" "}
            {overview.activeReceivableCount} piutang aktif
            {overview.overdueCount > 0
              ? ` · ${overview.overdueCount} lewat jatuh tempo`
              : ""}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingDebt(null);
            setDebtModalOpen(true);
          }}
          className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-md bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 md:h-10 md:w-auto"
        >
          <Plus className="size-4" strokeWidth={1.75} />
          <span>Catat utang / piutang</span>
        </button>
      </div>

      {/* Strip Ringkasan Horizontal */}
      <section
        aria-label="Ringkasan utang dan piutang"
        className="grid grid-cols-1 divide-y divide-slate-200 border-y border-slate-200 md:grid-cols-3 md:divide-x md:divide-y-0"
      >
        <div className="py-4 md:pr-6">
          <p className="text-xs font-medium text-slate-600">
            Total utang aktif (harus dibayar)
          </p>
          <p className="mt-1 font-mono text-xl leading-[1.2] font-medium tracking-[-0.02em] tabular-nums text-rose-700">
            {formatRupiah(overview.totalPayableRemaining)}
          </p>
        </div>

        <div className="py-4 md:px-6">
          <p className="text-xs font-medium text-slate-600">
            Total piutang aktif (akan diterima)
          </p>
          <p className="mt-1 font-mono text-xl leading-[1.2] font-medium tracking-[-0.02em] tabular-nums text-emerald-700">
            {formatRupiah(overview.totalReceivableRemaining)}
          </p>
        </div>

        <div className="py-4 md:pl-6">
          <p className="text-xs font-medium text-slate-600">
            Posisi bersih (piutang − utang)
          </p>
          <p
            className={cn(
              "mt-1 font-mono text-xl leading-[1.2] font-medium tracking-[-0.02em] tabular-nums",
              netPosition > 0
                ? "text-emerald-700"
                : netPosition < 0
                  ? "text-rose-700"
                  : "text-slate-900"
            )}
          >
            {netPosition > 0
              ? `+${formatRupiah(netPosition)}`
              : formatRupiah(netPosition)}
          </p>
        </div>
      </section>

      {/* Kontrol Tab & Filter Status */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-grid w-full grid-cols-2 gap-1 rounded-md bg-slate-100 p-1 sm:w-72">
          {DEBT_TYPE_TABS.map((tab) => {
            const active = activeTab === tab.type;
            const activeCount =
              tab.type === "PAYABLE"
                ? overview.activePayableCount
                : overview.activeReceivableCount;
            return (
              <button
                key={tab.type}
                type="button"
                onClick={() => setActiveTab(tab.type)}
                className={cn(
                  "h-9 cursor-pointer rounded-[4px] text-xs font-medium transition-colors",
                  active
                    ? "border border-slate-200/80 bg-white text-slate-900"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                {tab.label} ({activeCount})
              </button>
            );
          })}
        </div>

        <div className="inline-flex w-fit items-center gap-1 rounded-md border border-slate-200 bg-white p-1">
          {STATUS_FILTERS.map((filter) => {
            const active = statusFilter === filter.value;
            return (
              <button
                key={filter.value}
                type="button"
                onClick={() => setStatusFilter(filter.value)}
                className={cn(
                  "h-8 cursor-pointer rounded-[4px] px-3 text-xs font-medium transition-colors",
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                )}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Daftar Utang / Piutang */}
      {filteredItems.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white/50 p-10 text-center">
          <p className="text-sm font-medium text-slate-900">
            Belum ada catatan{" "}
            {activeTab === "PAYABLE" ? "utang" : "piutang"}{" "}
            {statusFilter === "ACTIVE"
              ? "aktif"
              : statusFilter === "SETTLED"
                ? "lunas"
                : ""}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
            Catat pinjaman atau piutang beserta tanggal jatuh tempo dan pantau
            progres cicilannya hingga lunas.
          </p>
          {statusFilter !== "SETTLED" ? (
            <div className="mt-5">
              <button
                type="button"
                onClick={() => {
                  setEditingDebt(null);
                  setDebtModalOpen(true);
                }}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800"
              >
                <Plus className="size-4" strokeWidth={1.75} />
                <span>
                  Catat {activeTab === "PAYABLE" ? "utang" : "piutang"}
                </span>
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {filteredItems.map((debt) => {
            const isExpanded = Boolean(expandedDebtIds[debt.id]);
            return (
              <li key={debt.id} className="px-4 py-4 sm:px-5">
                <div className="space-y-3">
                  {/* Baris atas: Nama pihak, status, nominal sisa */}
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-slate-900">
                          {debt.counterpartyName}
                        </p>
                        {debt.status === "SETTLED" ? (
                          <span className="rounded-[4px] border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                            Lunas
                          </span>
                        ) : debt.isOverdue ? (
                          <span className="text-[11px] font-medium text-rose-700">
                            Lewat jatuh tempo
                          </span>
                        ) : debt.isDueSoon ? (
                          <span className="text-[11px] font-medium text-amber-700">
                            Jatuh tempo segera
                          </span>
                        ) : null}
                      </div>

                      <p className="text-xs text-slate-500">
                        {debt.dueDate
                          ? `Jatuh tempo ${formatJakartaDate(debt.dueDate)}`
                          : "Tanpa tanggal jatuh tempo"}
                        {debt.note ? ` · ${debt.note}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <div className="text-left sm:text-right">
                        <p className="text-[11px] text-slate-500">
                          {debt.status === "SETTLED" ? "Total pokok" : "Sisa"}
                        </p>
                        <p className="font-mono text-sm font-medium tracking-[-0.02em] tabular-nums text-slate-900">
                          {debt.status === "SETTLED"
                            ? formatRupiah(debt.principalAmount)
                            : formatRupiah(debt.remainingAmount)}
                        </p>
                      </div>

                      <div className="flex items-center gap-0.5 border-l border-slate-200 pl-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDebt(debt);
                            setDebtModalOpen(true);
                          }}
                          aria-label={`Ubah catatan ${debt.counterpartyName}`}
                          title="Ubah catatan"
                          className="flex size-8 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Pencil className="size-3.5" strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteDebtTarget(debt)}
                          aria-label={`Hapus catatan ${debt.counterpartyName}`}
                          title="Hapus catatan"
                          className="flex size-8 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="size-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Progress Cicilan */}
                  <div className="space-y-1.5">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-slate-800 transition-all duration-200"
                        style={{ width: `${debt.percentage}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-mono tabular-nums">
                        Terbayar {formatRupiah(debt.paidAmount)} /{" "}
                        {formatRupiah(debt.principalAmount)}
                      </span>
                      <span className="font-mono font-medium tabular-nums text-slate-700">
                        {debt.percentage}%
                      </span>
                    </div>
                  </div>

                  {/* Baris Aksi Bawah */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => toggleExpanded(debt.id)}
                      className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900"
                    >
                      <span>
                        Riwayat cicilan ({debt.payments.length})
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="size-3.5" strokeWidth={1.5} />
                      ) : (
                        <ChevronDown className="size-3.5" strokeWidth={1.5} />
                      )}
                    </button>

                    {debt.status === "ACTIVE" ? (
                      <button
                        type="button"
                        onClick={() => setPaymentTarget(debt)}
                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 transition-colors hover:border-slate-300 hover:bg-slate-50"
                      >
                        <Plus className="size-3.5" strokeWidth={1.75} />
                        <span>Catat cicilan</span>
                      </button>
                    ) : null}
                  </div>

                  {/* Daftar Riwayat Cicilan (Expandable) */}
                  {isExpanded ? (
                    <div className="border-t border-slate-200 pt-3">
                      {debt.payments.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          Belum ada pembayaran cicilan yang dicatat.
                        </p>
                      ) : (
                        <ul className="divide-y divide-slate-100">
                          {debt.payments.map((payment) => (
                            <li
                              key={payment.id}
                              className="flex items-center justify-between gap-3 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-slate-700">
                                  {formatJakartaDate(payment.paidAt)}
                                  {payment.walletName
                                    ? ` · ${payment.walletName}`
                                    : ""}
                                </p>
                                {payment.note ? (
                                  <p className="truncate text-slate-500">
                                    {payment.note}
                                  </p>
                                ) : null}
                              </div>

                              <div className="flex shrink-0 items-center gap-2">
                                <span className="font-mono font-medium tabular-nums text-slate-900">
                                  {formatRupiah(payment.amount)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeletePaymentTarget(payment)
                                  }
                                  aria-label="Hapus cicilan"
                                  title="Hapus cicilan"
                                  className="flex size-7 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-700"
                                >
                                  <Trash2 className="size-3.5" strokeWidth={1.5} />
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Modal Tambah / Edit Utang & Piutang */}
      <div
        aria-hidden={!debtModalOpen}
        className={cn(
          "fixed inset-0 z-50 flex items-end justify-center transition-opacity duration-200 ease-out md:items-center md:px-4",
          debtModalOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        )}
      >
        <div
          aria-hidden="true"
          onClick={() => setDebtModalOpen(false)}
          className="fixed inset-0 bg-slate-900/20"
        />
        <div
          role="dialog"
          aria-modal={debtModalOpen}
          aria-labelledby="debt-modal-title"
          className={cn(
            "relative z-10 max-h-[90dvh] w-full overflow-y-auto rounded-t-xl border-t border-slate-200 bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] transition-transform duration-200 ease-out md:max-w-md md:rounded-lg md:border md:p-6",
            debtModalOpen
              ? "translate-y-0 md:scale-100"
              : "translate-y-full md:translate-y-0 md:scale-[0.98]"
          )}
        >
          <div className="flex items-center justify-between pb-4">
            <h2
              id="debt-modal-title"
              className="text-base font-semibold tracking-[-0.01em] text-slate-900"
            >
              {editingDebt ? "Ubah catatan" : "Catat utang / piutang"}
            </h2>
            <button
              type="button"
              tabIndex={debtModalOpen ? 0 : -1}
              onClick={() => setDebtModalOpen(false)}
              aria-label="Tutup form"
              className="flex size-9 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="size-4" strokeWidth={1.5} />
            </button>
          </div>

          <DebtFormBody
            key={debtFormResetKey}
            open={debtModalOpen}
            defaultType={activeTab}
            wallets={wallets}
            editingDebt={editingDebt}
            onClose={() => setDebtModalOpen(false)}
          />
        </div>
      </div>

      {/* Modal Catat Cicilan / Pelunasan */}
      <div
        aria-hidden={!paymentTarget}
        className={cn(
          "fixed inset-0 z-50 flex items-end justify-center transition-opacity duration-200 ease-out md:items-center md:px-4",
          paymentTarget
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        )}
      >
        <div
          aria-hidden="true"
          onClick={() => setPaymentTarget(null)}
          className="fixed inset-0 bg-slate-900/20"
        />
        <div
          role="dialog"
          aria-modal={Boolean(paymentTarget)}
          aria-labelledby="payment-modal-title"
          className={cn(
            "relative z-10 max-h-[90dvh] w-full overflow-y-auto rounded-t-xl border-t border-slate-200 bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] transition-transform duration-200 ease-out md:max-w-md md:rounded-lg md:border md:p-6",
            paymentTarget
              ? "translate-y-0 md:scale-100"
              : "translate-y-full md:translate-y-0 md:scale-[0.98]"
          )}
        >
          <div className="flex items-center justify-between pb-4">
            <h2
              id="payment-modal-title"
              className="text-base font-semibold tracking-[-0.01em] text-slate-900"
            >
              Catat cicilan / pelunasan
            </h2>
            <button
              type="button"
              tabIndex={paymentTarget ? 0 : -1}
              onClick={() => setPaymentTarget(null)}
              aria-label="Tutup form cicilan"
              className="flex size-9 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="size-4" strokeWidth={1.5} />
            </button>
          </div>

          {paymentTarget ? (
            <DebtPaymentFormBody
              key={paymentTarget.id}
              open={Boolean(paymentTarget)}
              debt={paymentTarget}
              wallets={wallets}
              onClose={() => setPaymentTarget(null)}
            />
          ) : null}
        </div>
      </div>

      {/* Dialog Konfirmasi Hapus Utang / Piutang */}
      <div
        aria-hidden={!deleteDebtTarget}
        className={cn(
          "fixed inset-0 z-50 flex items-center justify-center px-4 transition-opacity duration-150 ease-out",
          deleteDebtTarget
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        )}
      >
        <div
          aria-hidden="true"
          onClick={() => {
            if (!isMutating) setDeleteDebtTarget(null);
          }}
          className="fixed inset-0 bg-slate-900/20"
        />
        <div
          role="alertdialog"
          aria-modal={Boolean(deleteDebtTarget)}
          aria-labelledby="delete-debt-title"
          aria-describedby="delete-debt-desc"
          className={cn(
            "relative z-10 w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 transition-transform duration-150 ease-out",
            deleteDebtTarget ? "scale-100" : "scale-[0.98]"
          )}
        >
          <h2
            id="delete-debt-title"
            className="text-base font-semibold tracking-[-0.01em] text-slate-900"
          >
            Hapus catatan &ldquo;{deleteDebtTarget?.counterpartyName}&rdquo;?
          </h2>
          <p
            id="delete-debt-desc"
            className="mt-2 text-sm leading-relaxed text-slate-600"
          >
            Seluruh riwayat cicilan dan mutasi dompet yang terhubung dengan
            catatan ini akan ikut dihapus dan saldo dompet dihitung ulang.
          </p>

          <div className="mt-6 flex items-center justify-end gap-2">
            <button
              type="button"
              tabIndex={deleteDebtTarget ? 0 : -1}
              disabled={isMutating}
              onClick={() => setDeleteDebtTarget(null)}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Batal
            </button>
            <button
              type="button"
              tabIndex={deleteDebtTarget ? 0 : -1}
              disabled={isMutating}
              onClick={handleConfirmDeleteDebt}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md bg-rose-700 px-4 text-sm font-medium text-white transition-colors hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isMutating ? "Menghapus..." : "Ya, hapus"}
            </button>
          </div>
        </div>
      </div>

      {/* Dialog Konfirmasi Hapus Cicilan */}
      <div
        aria-hidden={!deletePaymentTarget}
        className={cn(
          "fixed inset-0 z-50 flex items-center justify-center px-4 transition-opacity duration-150 ease-out",
          deletePaymentTarget
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        )}
      >
        <div
          aria-hidden="true"
          onClick={() => {
            if (!isMutating) setDeletePaymentTarget(null);
          }}
          className="fixed inset-0 bg-slate-900/20"
        />
        <div
          role="alertdialog"
          aria-modal={Boolean(deletePaymentTarget)}
          aria-labelledby="delete-payment-title"
          aria-describedby="delete-payment-desc"
          className={cn(
            "relative z-10 w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 transition-transform duration-150 ease-out",
            deletePaymentTarget ? "scale-100" : "scale-[0.98]"
          )}
        >
          <h2
            id="delete-payment-title"
            className="text-base font-semibold tracking-[-0.01em] text-slate-900"
          >
            Hapus cicilan ini?
          </h2>
          <p
            id="delete-payment-desc"
            className="mt-2 text-sm leading-relaxed text-slate-600"
          >
            Pembayaran sebesar{" "}
            <span className="font-mono font-medium tabular-nums text-slate-900">
              {deletePaymentTarget
                ? formatRupiah(deletePaymentTarget.amount)
                : "Rp 0"}
            </span>{" "}
            akan dihapus. Jika sebelumnya berstatus Lunas, catatan akan kembali
            Aktif.
          </p>

          <div className="mt-6 flex items-center justify-end gap-2">
            <button
              type="button"
              tabIndex={deletePaymentTarget ? 0 : -1}
              disabled={isMutating}
              onClick={() => setDeletePaymentTarget(null)}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Batal
            </button>
            <button
              type="button"
              tabIndex={deletePaymentTarget ? 0 : -1}
              disabled={isMutating}
              onClick={handleConfirmDeletePayment}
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
