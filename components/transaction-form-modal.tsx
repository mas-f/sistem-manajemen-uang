"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Trash2, Wallet, X } from "lucide-react";
import { toast } from "sonner";
import type { TransactionType } from "@/app/generated/prisma/enums";
import type {
  TransactionFormOptions,
  TransactionRecord,
} from "@/lib/transactions";
import {
  formatNumericInput,
  formatRupiah,
  parseNumericInput,
} from "@/lib/money";
import { getJakartaDateKey } from "@/lib/date";
import { cn } from "@/lib/utils";
import {
  createTransactionAction,
  deleteTransactionAction,
  updateTransactionAction,
} from "@/app/actions/transaction";

interface TransactionFormModalProps {
  open: boolean;
  onClose: () => void;
  options: TransactionFormOptions;
  editingTransaction?: TransactionRecord | null;
}

const TYPE_TABS: Array<{ type: TransactionType; label: string }> = [
  { type: "EXPENSE", label: "Keluar" },
  { type: "INCOME", label: "Masuk" },
  { type: "TRANSFER", label: "Transfer" },
];

interface TransactionFormBodyProps {
  open: boolean;
  onClose: () => void;
  options: TransactionFormOptions;
  editingTransaction: TransactionRecord | null;
  onRequestDelete: () => void;
  isDeleting: boolean;
}

function TransactionFormBody({
  open,
  onClose,
  options,
  editingTransaction,
  onRequestDelete,
  isDeleting,
}: TransactionFormBodyProps) {
  const firstWalletId = options.wallets[0]?.id ?? "";
  const secondWalletId = options.wallets[1]?.id ?? "";
  const defaultExpenseCategory =
    options.categories.find((c) => c.type === "EXPENSE")?.id ?? "";

  const [type, setType] = useState<TransactionType>(
    editingTransaction?.type ?? "EXPENSE"
  );
  const [amountDisplay, setAmountDisplay] = useState(
    editingTransaction
      ? formatNumericInput(String(editingTransaction.amount))
      : ""
  );
  const [adminFeeDisplay, setAdminFeeDisplay] = useState(
    editingTransaction && editingTransaction.adminFee > 0
      ? formatNumericInput(String(editingTransaction.adminFee))
      : ""
  );
  const [walletId, setWalletId] = useState(
    editingTransaction?.walletId ?? firstWalletId
  );
  const [destinationWalletId, setDestinationWalletId] = useState(
    editingTransaction?.destinationWalletId ?? secondWalletId
  );
  const [categoryId, setCategoryId] = useState(
    editingTransaction?.categoryId ?? defaultExpenseCategory
  );
  const [occurredAt, setOccurredAt] = useState(
    editingTransaction?.occurredDateKey ?? getJakartaDateKey(new Date())
  );
  const [note, setNote] = useState(editingTransaction?.note ?? "");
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
        const alternative = options.wallets.find((w) => w.id !== walletId);
        setDestinationWalletId(alternative?.id ?? "");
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
      const alternative = options.wallets.find((w) => w.id !== nextWalletId);
      setDestinationWalletId(alternative?.id ?? "");
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const parsedAmount = parseNumericInput(amountDisplay);
    if (parsedAmount <= 0) {
      setFormError("Nominal wajib lebih dari Rp 0.");
      return;
    }

    if (!walletId) {
      setFormError("Pilih dompet terlebih dahulu.");
      return;
    }

    if (type === "TRANSFER") {
      if (!destinationWalletId) {
        setFormError("Pilih dompet tujuan transfer.");
        return;
      }
      if (destinationWalletId === walletId) {
        setFormError("Dompet tujuan harus berbeda dari dompet asal.");
        return;
      }
    } else if (!categoryId) {
      setFormError("Pilih kategori transaksi.");
      return;
    }

    const payload = {
      type,
      amount: parsedAmount,
      adminFee: type === "TRANSFER" ? parseNumericInput(adminFeeDisplay) : 0,
      walletId,
      destinationWalletId: type === "TRANSFER" ? destinationWalletId : "",
      categoryId: type === "TRANSFER" ? "" : categoryId,
      occurredAt,
      note: note.trim(),
    };

    startSubmit(async () => {
      const result = editingTransaction
        ? await updateTransactionAction(editingTransaction.id, payload)
        : await createTransactionAction(payload);

      if (!result.ok) {
        setFormError(result.error ?? "Gagal menyimpan transaksi.");
        return;
      }

      toast.success(
        editingTransaction
          ? "Transaksi berhasil diperbarui."
          : "Transaksi berhasil dicatat."
      );
      onClose();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Segmented Control Tipe Transaksi */}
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

      {/* Input Nominal Utama (DESIGN.md §4.2) */}
      <div>
        <label
          htmlFor="tx-amount"
          className="mb-1 block text-xs font-medium text-slate-700"
        >
          Nominal
        </label>
        <div className="flex items-baseline gap-2 border-b border-slate-300 pb-2 focus-within:border-slate-900">
          <span className="font-mono text-xl text-slate-400">Rp</span>
          <input
            id="tx-amount"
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
          Anda perlu minimal 2 dompet aktif untuk mencatat transfer antar
          dompet.{" "}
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
                htmlFor="tx-wallet"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                {type === "TRANSFER" ? "Dari dompet" : "Dompet"}
              </label>
              <select
                id="tx-wallet"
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
                  htmlFor="tx-dest-wallet"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Ke dompet
                </label>
                <select
                  id="tx-dest-wallet"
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
                  htmlFor="tx-category"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Kategori
                </label>
                <select
                  id="tx-category"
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

          {/* Biaya Admin (khusus Transfer) */}
          {type === "TRANSFER" ? (
            <div>
              <label
                htmlFor="tx-admin-fee"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Biaya admin (opsional)
              </label>
              <div className="flex h-11 items-center rounded-md border border-slate-200 bg-white px-3 focus-within:border-slate-900 focus-within:ring-1 focus-within:ring-slate-900 md:h-10">
                <span className="mr-2 font-mono text-sm text-slate-400">
                  Rp
                </span>
                <input
                  id="tx-admin-fee"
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
              <p className="mt-1.5 text-xs text-slate-500">
                Nilai pokok transfer tidak dihitung sebagai pengeluaran. Biaya
                admin memotong dompet asal dan dicatat sebagai biaya keluar.
              </p>
            </div>
          ) : null}

          {/* Tanggal & Catatan */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="tx-date"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Tanggal
              </label>
              <input
                id="tx-date"
                type="date"
                tabIndex={open ? 0 : -1}
                value={occurredAt}
                onChange={(e) => setOccurredAt(e.target.value)}
                required
                className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 md:h-10"
              />
            </div>

            <div>
              <label
                htmlFor="tx-note"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Catatan (opsional)
              </label>
              <input
                id="tx-note"
                type="text"
                tabIndex={open ? 0 : -1}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Mis. Makan siang, top up"
                maxLength={200}
                className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 md:h-10"
              />
            </div>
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

      {/* Baris Tombol Aksi */}
      <div className="flex items-center justify-between gap-2 pt-2">
        {editingTransaction ? (
          <button
            type="button"
            tabIndex={open ? 0 : -1}
            disabled={isSubmitting || isDeleting}
            onClick={onRequestDelete}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Trash2 className="size-4" strokeWidth={1.5} />
            <span>Hapus</span>
          </button>
        ) : (
          <span />
        )}

        <div className="flex items-center gap-2">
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
              : editingTransaction
                ? "Simpan perubahan"
                : "Simpan"}
          </button>
        </div>
      </div>
    </form>
  );
}

export function TransactionFormModal({
  open,
  onClose,
  options,
  editingTransaction = null,
}: TransactionFormModalProps) {
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [isDeleting, startDelete] = useTransition();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (deleteConfirmOpen) {
        if (!isDeleting) setDeleteConfirmOpen(false);
        return;
      }
      onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, deleteConfirmOpen, isDeleting, onClose]);

  function handleConfirmDelete() {
    if (!editingTransaction) return;
    const id = editingTransaction.id;

    startDelete(async () => {
      const result = await deleteTransactionAction(id);
      if (!result.ok) {
        toast.error(result.error ?? "Gagal menghapus transaksi.");
        return;
      }
      toast.success("Transaksi berhasil dihapus.");
      setDeleteConfirmOpen(false);
      onClose();
    });
  }

  const hasWallets = options.wallets.length > 0;
  const formResetKey = open ? (editingTransaction?.id ?? "new") : "closed";

  return (
    <>
      <div
        aria-hidden={!open}
        className={cn(
          "fixed inset-0 z-50 flex items-end justify-center transition-opacity duration-200 ease-out md:items-center md:px-4",
          open
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        )}
      >
        <div
          aria-hidden="true"
          onClick={() => {
            if (!isDeleting) {
              setDeleteConfirmOpen(false);
              onClose();
            }
          }}
          className="fixed inset-0 bg-slate-900/20"
        />

        <div
          role="dialog"
          aria-modal={open}
          aria-labelledby="tx-modal-title"
          className={cn(
            "relative z-10 max-h-[90dvh] w-full overflow-y-auto rounded-t-xl border-t border-slate-200 bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] transition-transform duration-200 ease-out md:max-w-md md:rounded-lg md:border md:p-6",
            open
              ? "translate-y-0 md:scale-100"
              : "translate-y-full md:translate-y-0 md:scale-[0.98]"
          )}
        >
          <div className="flex items-center justify-between pb-4">
            <h2
              id="tx-modal-title"
              className="text-base font-semibold tracking-[-0.01em] text-slate-900"
            >
              {editingTransaction ? "Ubah transaksi" : "Catat transaksi"}
            </h2>
            <button
              type="button"
              tabIndex={open ? 0 : -1}
              onClick={() => {
                setDeleteConfirmOpen(false);
                onClose();
              }}
              aria-label="Tutup form transaksi"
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
                Tambahkan minimal satu dompet (Tunai, Rekening Bank, atau
                E-Wallet) sebelum mulai mencatat transaksi.
              </p>
              <div className="mt-5 flex justify-center gap-2">
                <button
                  type="button"
                  tabIndex={open ? 0 : -1}
                  onClick={onClose}
                  className="inline-flex h-10 cursor-pointer items-center rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Tutup
                </button>
                <Link
                  href="/dompet"
                  tabIndex={open ? 0 : -1}
                  onClick={onClose}
                  className="inline-flex h-10 items-center rounded-md bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800"
                >
                  Ke halaman Dompet
                </Link>
              </div>
            </div>
          ) : (
            <TransactionFormBody
              key={formResetKey}
              open={open}
              onClose={() => {
                setDeleteConfirmOpen(false);
                onClose();
              }}
              options={options}
              editingTransaction={editingTransaction}
              onRequestDelete={() => setDeleteConfirmOpen(true)}
              isDeleting={isDeleting}
            />
          )}
        </div>
      </div>

      {/* Dialog Konfirmasi Hapus Transaksi */}
      <div
        aria-hidden={!deleteConfirmOpen}
        className={cn(
          "fixed inset-0 z-[60] flex items-center justify-center px-4 transition-opacity duration-150 ease-out",
          deleteConfirmOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        )}
      >
        <div
          aria-hidden="true"
          onClick={() => {
            if (!isDeleting) setDeleteConfirmOpen(false);
          }}
          className="fixed inset-0 bg-slate-900/20"
        />
        <div
          role="alertdialog"
          aria-modal={deleteConfirmOpen}
          aria-labelledby="delete-tx-title"
          aria-describedby="delete-tx-desc"
          className={cn(
            "relative z-10 w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 transition-transform duration-150 ease-out",
            deleteConfirmOpen ? "scale-100" : "scale-[0.98]"
          )}
        >
          <h2
            id="delete-tx-title"
            className="text-base font-semibold tracking-[-0.01em] text-slate-900"
          >
            Hapus transaksi ini?
          </h2>
          <p
            id="delete-tx-desc"
            className="mt-2 text-sm leading-relaxed text-slate-600"
          >
            Catatan sebesar{" "}
            <span className="font-mono font-medium tabular-nums text-slate-900">
              {editingTransaction
                ? formatRupiah(editingTransaction.amount)
                : "Rp 0"}
            </span>{" "}
            akan dihapus permanen dan saldo dompet terkait otomatis dihitung
            ulang.
          </p>

          <div className="mt-6 flex items-center justify-end gap-2">
            <button
              type="button"
              tabIndex={deleteConfirmOpen ? 0 : -1}
              disabled={isDeleting}
              onClick={() => setDeleteConfirmOpen(false)}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Batal
            </button>
            <button
              type="button"
              tabIndex={deleteConfirmOpen ? 0 : -1}
              disabled={isDeleting}
              onClick={handleConfirmDelete}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md bg-rose-700 px-4 text-sm font-medium text-white transition-colors hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isDeleting ? "Menghapus..." : "Ya, hapus"}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
