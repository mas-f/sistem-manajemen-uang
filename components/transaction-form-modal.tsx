"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  ExternalLink,
  ImagePlus,
  Loader2,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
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

const MAX_RECEIPT_BYTES = 1 * 1024 * 1024; // 1 MB

function toReceiptProxyUrl(blobUrl: string): string {
  return `/api/receipts?url=${encodeURIComponent(blobUrl)}`;
}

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

async function cleanupUnsavedBlob(url: string) {
  try {
    await fetch("/api/upload/receipt", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
  } catch {
    // Abaikan kegagalan cleanup non-kritis
  }
}

interface TransactionFormBodyProps {
  open: boolean;
  onClose: () => void;
  options: TransactionFormOptions;
  editingTransaction: TransactionRecord | null;
  onRequestDelete: () => void;
  onOpenPreview: (url: string) => void;
  isDeleting: boolean;
}

function TransactionFormBody({
  open,
  onClose,
  options,
  editingTransaction,
  onRequestDelete,
  onOpenPreview,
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
  const [receiptUrl, setReceiptUrl] = useState<string | null>(
    editingTransaction?.receiptUrl ?? null
  );
  const [unsavedUploadedUrl, setUnsavedUploadedUrl] = useState<string | null>(
    null
  );
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, startSubmit] = useTransition();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredCategories = options.categories.filter((c) =>
    type === "INCOME" ? c.type === "INCOME" : c.type === "EXPENSE"
  );
  const canTransfer = options.wallets.length >= 2;

  function handleCancel() {
    if (unsavedUploadedUrl) {
      void cleanupUnsavedBlob(unsavedUploadedUrl);
      setUnsavedUploadedUrl(null);
    }
    onClose();
  }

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

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadError(null);

    const mime = file.type.toLowerCase();
    if (!mime.startsWith("image/") || mime === "image/svg+xml") {
      setUploadError(
        "Hanya file gambar (JPG, PNG, WebP, GIF, dll.) yang diizinkan. PDF tidak didukung."
      );
      return;
    }

    if (file.size > MAX_RECEIPT_BYTES) {
      setUploadError("Ukuran gambar melebihi batas maksimal 1 MB.");
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/upload/receipt", {
        method: "POST",
        body: formData,
      });

      const result = (await response.json()) as {
        ok?: boolean;
        url?: string;
        error?: string;
      };

      if (!response.ok || !result.ok || !result.url) {
        setUploadError(result.error ?? "Gagal mengunggah gambar.");
        return;
      }

      // Jika sebelumnya sudah upload gambar baru di sesi form ini, bersihkan yang lama
      if (unsavedUploadedUrl) {
        void cleanupUnsavedBlob(unsavedUploadedUrl);
      }

      setReceiptUrl(result.url);
      setUnsavedUploadedUrl(result.url);
    } catch {
      setUploadError("Gagal menghubungi server saat mengunggah gambar.");
    } finally {
      setIsUploading(false);
    }
  }

  function handleRemoveReceipt() {
    setUploadError(null);
    if (unsavedUploadedUrl && receiptUrl === unsavedUploadedUrl) {
      void cleanupUnsavedBlob(unsavedUploadedUrl);
      setUnsavedUploadedUrl(null);
    }
    setReceiptUrl(null);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (isUploading) {
      setFormError("Tunggu proses unggah gambar selesai.");
      return;
    }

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
      receiptUrl: receiptUrl ?? "",
    };

    startSubmit(async () => {
      const result = editingTransaction
        ? await updateTransactionAction(editingTransaction.id, payload)
        : await createTransactionAction(payload);

      if (!result.ok) {
        setFormError(result.error ?? "Gagal menyimpan transaksi.");
        return;
      }

      // Sudah tersimpan di DB, jangan dihapus saat modal ditutup
      setUnsavedUploadedUrl(null);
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
            onClick={handleCancel}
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

          {/* Bukti Transaksi (Gambar saja, maks. 1 MB) */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-700">
              Bukti transaksi (opsional)
            </span>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/heic,image/heif"
              onChange={handleFileChange}
              className="hidden"
            />

            {isUploading ? (
              <div className="flex h-14 items-center justify-center gap-2 rounded-md border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-600">
                <Loader2
                  className="size-4 animate-spin text-slate-600"
                  strokeWidth={1.75}
                />
                <span>Mengunggah gambar...</span>
              </div>
            ) : receiptUrl ? (
              <div className="flex items-center justify-between gap-3 rounded-md border border-slate-200 bg-white p-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={toReceiptProxyUrl(receiptUrl)}
                    alt="Preview bukti transaksi"
                    className="size-12 shrink-0 rounded border border-slate-200 object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-slate-900">
                      Bukti terlampir
                    </p>
                    <button
                      type="button"
                      tabIndex={open ? 0 : -1}
                      onClick={() => onOpenPreview(receiptUrl)}
                      className="mt-0.5 cursor-pointer text-xs text-slate-600 underline underline-offset-2 hover:text-slate-900"
                    >
                      Lihat ukuran penuh
                    </button>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    tabIndex={open ? 0 : -1}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-8 cursor-pointer items-center rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                  >
                    Ganti
                  </button>
                  <button
                    type="button"
                    tabIndex={open ? 0 : -1}
                    onClick={handleRemoveReceipt}
                    aria-label="Hapus bukti transaksi"
                    title="Hapus bukti"
                    className="flex size-8 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <X className="size-4" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                tabIndex={open ? 0 : -1}
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-slate-300 bg-slate-50/50 px-3 py-3.5 text-xs text-slate-600 transition-colors hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900"
              >
                <ImagePlus className="size-4 text-slate-400" strokeWidth={1.5} />
                <span>Unggah foto struk / bukti (gambar, maks. 1 MB)</span>
              </button>
            )}

            {uploadError ? (
              <p
                role="alert"
                className="mt-1.5 text-xs text-rose-700"
              >
                {uploadError}
              </p>
            ) : null}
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
            disabled={isSubmitting || isDeleting || isUploading}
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
            disabled={isSubmitting || isUploading}
            onClick={handleCancel}
            className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Batal
          </button>
          <button
            type="submit"
            tabIndex={open ? 0 : -1}
            disabled={
              isSubmitting ||
              isUploading ||
              (type === "TRANSFER" && !canTransfer)
            }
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
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDeleting, startDelete] = useTransition();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (previewUrl) {
        setPreviewUrl(null);
        return;
      }
      if (deleteConfirmOpen) {
        if (!isDeleting) setDeleteConfirmOpen(false);
        return;
      }
      onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, previewUrl, deleteConfirmOpen, isDeleting, onClose]);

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
              setPreviewUrl(null);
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
                setPreviewUrl(null);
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
                setPreviewUrl(null);
                onClose();
              }}
              options={options}
              editingTransaction={editingTransaction}
              onRequestDelete={() => setDeleteConfirmOpen(true)}
              onOpenPreview={(url) => setPreviewUrl(url)}
              isDeleting={isDeleting}
            />
          )}
        </div>
      </div>

      {/* Lightbox Preview Bukti Transaksi */}
      {previewUrl ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau bukti transaksi"
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
        >
          <div
            aria-hidden="true"
            onClick={() => setPreviewUrl(null)}
            className="fixed inset-0 bg-slate-900/60"
          />
          <div className="relative z-10 flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <span className="text-sm font-medium text-slate-900">
                Bukti transaksi
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={toReceiptProxyUrl(previewUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                >
                  <ExternalLink className="size-3.5" strokeWidth={1.5} />
                  <span>Buka tab baru</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewUrl(null)}
                  aria-label="Tutup pratinjau"
                  className="flex size-8 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                >
                  <X className="size-4" strokeWidth={1.5} />
                </button>
              </div>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto bg-slate-50 p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={toReceiptProxyUrl(previewUrl)}
                alt="Bukti transaksi ukuran penuh"
                className="max-h-[75dvh] w-auto rounded object-contain"
              />
            </div>
          </div>
        </div>
      ) : null}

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
