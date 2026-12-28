"use client";

import { useEffect, useState, useTransition } from "react";
import {
  Archive,
  ArchiveRestore,
  Banknote,
  Building2,
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { WalletType } from "@/app/generated/prisma/enums";
import type { WalletsOverview, WalletWithBalance } from "@/lib/wallets";
import {
  formatNumericInput,
  formatRupiah,
  parseNumericInput,
} from "@/lib/money";
import { cn } from "@/lib/utils";
import {
  archiveWalletAction,
  createWalletAction,
  deleteWalletAction,
  restoreWalletAction,
  updateWalletAction,
} from "@/app/actions/wallet";

const WALLET_GROUPS: Array<{
  type: WalletType;
  label: string;
  shortLabel: string;
  namePlaceholder: string;
  institutionPlaceholder: string;
}> = [
  {
    type: "CASH",
    label: "Tunai",
    shortLabel: "Tunai",
    namePlaceholder: "Contoh: Dompet Tunai",
    institutionPlaceholder: "",
  },
  {
    type: "BANK",
    label: "Rekening Bank",
    shortLabel: "Rekening",
    namePlaceholder: "Contoh: BCA Utama",
    institutionPlaceholder: "Contoh: BCA, Mandiri, BRI, BSI",
  },
  {
    type: "EWALLET",
    label: "E-Wallet",
    shortLabel: "E-Wallet",
    namePlaceholder: "Contoh: GoPay Harian",
    institutionPlaceholder: "Contoh: GoPay, DANA, OVO, ShopeePay",
  },
];

function WalletTypeIcon({ type }: { type: WalletType }) {
  if (type === "CASH") {
    return (
      <Banknote className="size-4 shrink-0 text-slate-400" strokeWidth={1.5} />
    );
  }
  if (type === "BANK") {
    return (
      <Building2 className="size-4 shrink-0 text-slate-400" strokeWidth={1.5} />
    );
  }
  return (
    <Smartphone className="size-4 shrink-0 text-slate-400" strokeWidth={1.5} />
  );
}

export function WalletsView({ overview }: { overview: WalletsOverview }) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<WalletWithBalance | null>(
    null
  );
  const [archiveTarget, setArchiveTarget] = useState<WalletWithBalance | null>(
    null
  );
  const [deleteTarget, setDeleteTarget] = useState<WalletWithBalance | null>(
    null
  );
  const [showArchived, setShowArchived] = useState(false);

  // Form state
  const [type, setType] = useState<WalletType>("CASH");
  const [name, setName] = useState("");
  const [institution, setInstitution] = useState("");
  const [balanceDisplay, setBalanceDisplay] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [isSubmitting, startSubmit] = useTransition();
  const [isMutating, startMutate] = useTransition();

  useEffect(() => {
    if (!formOpen && !archiveTarget && !deleteTarget) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (formOpen && !isSubmitting) {
        setFormOpen(false);
      }
      if (archiveTarget && !isMutating) {
        setArchiveTarget(null);
      }
      if (deleteTarget && !isMutating) {
        setDeleteTarget(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [formOpen, archiveTarget, deleteTarget, isSubmitting, isMutating]);

  function openCreateForm(defaultType: WalletType = "CASH") {
    setEditingWallet(null);
    setType(defaultType);
    setName("");
    setInstitution("");
    setBalanceDisplay("");
    setFormError(null);
    setFormOpen(true);
  }

  function openEditForm(wallet: WalletWithBalance) {
    setEditingWallet(wallet);
    setType(wallet.type);
    setName(wallet.name);
    setInstitution(wallet.institution ?? "");
    setBalanceDisplay(
      wallet.initialBalance > 0
        ? formatNumericInput(String(wallet.initialBalance))
        : ""
    );
    setFormError(null);
    setFormOpen(true);
  }

  function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError("Nama dompet wajib diisi.");
      return;
    }

    const parsedBalance = parseNumericInput(balanceDisplay);

    const payload = {
      name: trimmedName,
      type,
      institution: type === "CASH" ? "" : institution.trim(),
      initialBalance: parsedBalance,
    };

    startSubmit(async () => {
      const result = editingWallet
        ? await updateWalletAction(editingWallet.id, payload)
        : await createWalletAction(payload);

      if (!result.ok) {
        setFormError(result.error ?? "Terjadi kesalahan saat menyimpan.");
        return;
      }

      toast.success(
        editingWallet
          ? "Dompet berhasil diperbarui."
          : "Dompet baru berhasil ditambahkan."
      );
      setFormOpen(false);
    });
  }

  function handleConfirmArchive() {
    if (!archiveTarget) return;
    const target = archiveTarget;

    startMutate(async () => {
      const result = await archiveWalletAction(target.id);
      if (!result.ok) {
        toast.error(result.error ?? "Gagal mengarsipkan dompet.");
        return;
      }
      toast.success(`Dompet "${target.name}" diarsipkan.`);
      setArchiveTarget(null);
    });
  }

  function handleRestore(wallet: WalletWithBalance) {
    startMutate(async () => {
      const result = await restoreWalletAction(wallet.id);
      if (!result.ok) {
        toast.error(result.error ?? "Gagal memulihkan dompet.");
        return;
      }
      toast.success(`Dompet "${wallet.name}" dipulihkan.`);
    });
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;

    startMutate(async () => {
      const result = await deleteWalletAction(target.id);
      if (!result.ok) {
        toast.error(result.error ?? "Gagal menghapus dompet.");
        return;
      }
      toast.success(`Dompet "${target.name}" dihapus permanen.`);
      setDeleteTarget(null);
    });
  }

  const activeGroupConfig =
    WALLET_GROUPS.find((g) => g.type === type) ?? WALLET_GROUPS[0];

  const groupedActiveWallets = WALLET_GROUPS.map((group) => ({
    ...group,
    items: overview.wallets.filter((w) => w.type === group.type),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="space-y-8 md:space-y-10">
      {/* Header 1 baris */}
      <div className="flex items-end justify-between gap-4">
        <div className="hidden md:block">
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-slate-900">
            Dompet
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            {overview.wallets.length} dompet aktif
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateForm("CASH")}
          className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-md bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 md:h-10 md:w-auto"
        >
          <Plus className="size-4" strokeWidth={1.75} />
          <span>Tambah dompet</span>
        </button>
      </div>

      {/* Jangkar Visual Utama: Total Saldo Terbuka */}
      <section aria-label="Ringkasan saldo dompet" className="space-y-6">
        <div>
          <p className="text-xs font-medium tracking-[0.02em] text-slate-600">
            Total saldo seluruh dompet
          </p>
          <p className="mt-1.5 font-mono text-[clamp(1.875rem,4vw,2.5rem)] leading-[1.1] font-medium tracking-[-0.03em] tabular-nums text-slate-900">
            {formatRupiah(overview.totalBalance)}
          </p>
        </div>

        {/* Strip 3 Jenis Dompet */}
        <div className="grid grid-cols-1 divide-y divide-slate-200 border-y border-slate-200 md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="py-4 md:pr-6">
            <p className="text-xs font-medium text-slate-600">Tunai</p>
            <p className="mt-1 font-mono text-xl leading-[1.2] font-medium tracking-[-0.02em] tabular-nums text-slate-900">
              {formatRupiah(overview.totalsByType.CASH)}
            </p>
          </div>

          <div className="py-4 md:px-6">
            <p className="text-xs font-medium text-slate-600">Rekening Bank</p>
            <p className="mt-1 font-mono text-xl leading-[1.2] font-medium tracking-[-0.02em] tabular-nums text-slate-900">
              {formatRupiah(overview.totalsByType.BANK)}
            </p>
          </div>

          <div className="py-4 md:pl-6">
            <p className="text-xs font-medium text-slate-600">E-Wallet</p>
            <p className="mt-1 font-mono text-xl leading-[1.2] font-medium tracking-[-0.02em] tabular-nums text-slate-900">
              {formatRupiah(overview.totalsByType.EWALLET)}
            </p>
          </div>
        </div>
      </section>

      {/* Daftar Dompet Aktif */}
      {groupedActiveWallets.length === 0 ? (
        <section className="rounded-lg border border-dashed border-slate-300 bg-white/50 p-10 text-center">
          <p className="text-sm font-medium text-slate-900">
            Belum ada dompet yang terdaftar
          </p>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
            Buat dompet pertama Anda — seperti Dompet Tunai, Rekening BCA, atau
            GoPay — agar transaksi harian langsung terhitung otomatis.
          </p>
          <div className="mt-5">
            <button
              type="button"
              onClick={() => openCreateForm("CASH")}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800"
            >
              <Plus className="size-4" strokeWidth={1.75} />
              <span>Tambah dompet pertama</span>
            </button>
          </div>
        </section>
      ) : (
        <div className="space-y-8">
          {groupedActiveWallets.map((group) => (
            <section
              key={group.type}
              aria-labelledby={`group-${group.type}`}
              className="space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2
                  id={`group-${group.type}`}
                  className="text-sm font-semibold tracking-[-0.01em] text-slate-900"
                >
                  {group.label}
                </h2>
                <span className="text-xs text-slate-500">
                  {group.items.length} dompet
                </span>
              </div>

              <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                {group.items.map((wallet) => {
                  const metaParts: string[] = [];
                  if (wallet.institution) {
                    metaParts.push(wallet.institution);
                  }
                  metaParts.push(
                    `Saldo awal ${formatRupiah(wallet.initialBalance)}`
                  );
                  if (wallet.transactionCount > 0) {
                    metaParts.push(`${wallet.transactionCount} transaksi`);
                  }

                  return (
                    <li
                      key={wallet.id}
                      className="flex min-h-[60px] items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-slate-50"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <WalletTypeIcon type={wallet.type} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {wallet.name}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {metaParts.join(" · ")}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                        <span className="text-right font-mono text-sm font-medium tracking-[-0.02em] tabular-nums text-slate-900">
                          {formatRupiah(wallet.balance)}
                        </span>

                        <div className="flex items-center gap-1 border-l border-slate-200 pl-2 sm:pl-3">
                          <button
                            type="button"
                            onClick={() => openEditForm(wallet)}
                            aria-label={`Ubah ${wallet.name}`}
                            title="Ubah dompet"
                            className="flex size-9 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Pencil className="size-4" strokeWidth={1.5} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setArchiveTarget(wallet)}
                            aria-label={`Arsipkan ${wallet.name}`}
                            title="Arsipkan dompet"
                            className="flex size-9 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Archive className="size-4" strokeWidth={1.5} />
                          </button>
                          {wallet.canDelete ? (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(wallet)}
                              aria-label={`Hapus permanen ${wallet.name}`}
                              title="Hapus permanen (belum ada transaksi)"
                              className="flex size-9 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Trash2 className="size-4" strokeWidth={1.5} />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {/* Bagian Dompet Diarsipkan */}
      {overview.archivedWallets.length > 0 ? (
        <section className="border-t border-slate-200 pt-6">
          <button
            type="button"
            onClick={() => setShowArchived((prev) => !prev)}
            className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900"
          >
            <span>
              Dompet diarsipkan ({overview.archivedWallets.length})
            </span>
            {showArchived ? (
              <ChevronUp className="size-3.5" strokeWidth={1.5} />
            ) : (
              <ChevronDown className="size-3.5" strokeWidth={1.5} />
            )}
          </button>

          {showArchived ? (
            <ul className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
              {overview.archivedWallets.map((wallet) => (
                <li
                  key={wallet.id}
                  className="flex min-h-[56px] items-center justify-between gap-4 px-4 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <WalletTypeIcon type={wallet.type} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-600">
                        {wallet.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        Saldo terakhir{" "}
                        <span className="font-mono tabular-nums">
                          {formatRupiah(wallet.balance)}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => handleRestore(wallet)}
                      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <ArchiveRestore className="size-3.5" strokeWidth={1.5} />
                      <span>Pulihkan</span>
                    </button>
                    {wallet.canDelete ? (
                      <button
                        type="button"
                        disabled={isMutating}
                        onClick={() => setDeleteTarget(wallet)}
                        aria-label={`Hapus permanen ${wallet.name}`}
                        title="Hapus permanen"
                        className="flex size-9 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <Trash2 className="size-4" strokeWidth={1.5} />
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {/* Form Tambah / Edit Dompet (Bottom Sheet di Mobile, Dialog di Desktop) */}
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
          onClick={() => {
            if (!isSubmitting) setFormOpen(false);
          }}
          className="fixed inset-0 bg-slate-900/20"
        />

        <div
          role="dialog"
          aria-modal={formOpen}
          aria-labelledby="wallet-form-title"
          className={cn(
            "relative z-10 w-full rounded-t-xl border-t border-slate-200 bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] transition-transform duration-200 ease-out md:max-w-md md:rounded-lg md:border md:p-6",
            formOpen
              ? "translate-y-0 md:scale-100"
              : "translate-y-full md:translate-y-0 md:scale-[0.98]"
          )}
        >
          <div className="flex items-center justify-between pb-4">
            <h2
              id="wallet-form-title"
              className="text-base font-semibold tracking-[-0.01em] text-slate-900"
            >
              {editingWallet ? "Ubah dompet" : "Tambah dompet"}
            </h2>
            <button
              type="button"
              tabIndex={formOpen ? 0 : -1}
              disabled={isSubmitting}
              onClick={() => setFormOpen(false)}
              aria-label="Tutup form"
              className="flex size-9 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="size-4" strokeWidth={1.5} />
            </button>
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-4">
            {/* Segmented Control Jenis Dompet */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Jenis dompet
              </label>
              <div className="grid grid-cols-3 gap-1 rounded-md bg-slate-100 p-1">
                {WALLET_GROUPS.map((option) => {
                  const active = type === option.type;
                  return (
                    <button
                      key={option.type}
                      type="button"
                      tabIndex={formOpen ? 0 : -1}
                      onClick={() => setType(option.type)}
                      className={cn(
                        "h-9 cursor-pointer rounded-[4px] text-xs font-medium transition-colors",
                        active
                          ? "border border-slate-200/80 bg-white text-slate-900"
                          : "text-slate-600 hover:text-slate-900"
                      )}
                    >
                      {option.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Nama Dompet */}
            <div>
              <label
                htmlFor="wallet-name"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Nama dompet
              </label>
              <input
                id="wallet-name"
                type="text"
                tabIndex={formOpen ? 0 : -1}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={activeGroupConfig.namePlaceholder}
                maxLength={60}
                required
                className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 md:h-10"
              />
            </div>

            {/* Institusi (untuk Bank & E-Wallet) */}
            {type !== "CASH" ? (
              <div>
                <label
                  htmlFor="wallet-institution"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  {type === "BANK"
                    ? "Nama bank (opsional)"
                    : "Penyedia e-wallet (opsional)"}
                </label>
                <input
                  id="wallet-institution"
                  type="text"
                  tabIndex={formOpen ? 0 : -1}
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder={activeGroupConfig.institutionPlaceholder}
                  maxLength={60}
                  className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 md:h-10"
                />
              </div>
            ) : null}

            {/* Saldo Awal */}
            <div>
              <label
                htmlFor="wallet-initial-balance"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Saldo awal
              </label>
              <div className="flex h-11 items-center rounded-md border border-slate-200 bg-white px-3 focus-within:border-slate-900 focus-within:ring-1 focus-within:ring-slate-900 md:h-10">
                <span className="mr-2 font-mono text-sm text-slate-400">
                  Rp
                </span>
                <input
                  id="wallet-initial-balance"
                  type="text"
                  inputMode="numeric"
                  tabIndex={formOpen ? 0 : -1}
                  value={balanceDisplay}
                  onChange={(e) =>
                    setBalanceDisplay(formatNumericInput(e.target.value))
                  }
                  placeholder="0"
                  className="w-full bg-transparent font-mono text-sm font-medium tabular-nums text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                Saldo berjalan dihitung otomatis dari saldo awal ditambah
                seluruh transaksi pada dompet ini.
              </p>
            </div>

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
                tabIndex={formOpen ? 0 : -1}
                disabled={isSubmitting}
                onClick={() => setFormOpen(false)}
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Batal
              </button>
              <button
                type="submit"
                tabIndex={formOpen ? 0 : -1}
                disabled={isSubmitting}
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting
                  ? "Menyimpan..."
                  : editingWallet
                    ? "Simpan perubahan"
                    : "Simpan dompet"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Dialog Konfirmasi Arsip Dompet */}
      <div
        aria-hidden={!archiveTarget}
        className={cn(
          "fixed inset-0 z-50 flex items-center justify-center px-4 transition-opacity duration-150 ease-out",
          archiveTarget
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        )}
      >
        <div
          aria-hidden="true"
          onClick={() => {
            if (!isMutating) setArchiveTarget(null);
          }}
          className="fixed inset-0 bg-slate-900/20"
        />

        <div
          role="alertdialog"
          aria-modal={Boolean(archiveTarget)}
          aria-labelledby="archive-wallet-title"
          aria-describedby="archive-wallet-desc"
          className={cn(
            "relative z-10 w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 transition-transform duration-150 ease-out",
            archiveTarget ? "scale-100" : "scale-[0.98]"
          )}
        >
          <h2
            id="archive-wallet-title"
            className="text-base font-semibold tracking-[-0.01em] text-slate-900"
          >
            Arsipkan dompet &ldquo;{archiveTarget?.name}&rdquo;?
          </h2>
          <p
            id="archive-wallet-desc"
            className="mt-2 text-sm leading-relaxed text-slate-600"
          >
            Dompet yang diarsipkan tidak ditampilkan di daftar aktif dan total
            saldo, namun seluruh riwayat transaksinya tetap aman dan bisa
            dipulihkan kapan saja.
          </p>

          <div className="mt-6 flex items-center justify-end gap-2">
            <button
              type="button"
              tabIndex={archiveTarget ? 0 : -1}
              disabled={isMutating}
              onClick={() => setArchiveTarget(null)}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Batal
            </button>
            <button
              type="button"
              tabIndex={archiveTarget ? 0 : -1}
              disabled={isMutating}
              onClick={handleConfirmArchive}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isMutating ? "Mengarsipkan..." : "Ya, arsipkan"}
            </button>
          </div>
        </div>
      </div>

      {/* Dialog Konfirmasi Hapus Permanen */}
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
          aria-labelledby="delete-wallet-title"
          aria-describedby="delete-wallet-desc"
          className={cn(
            "relative z-10 w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 transition-transform duration-150 ease-out",
            deleteTarget ? "scale-100" : "scale-[0.98]"
          )}
        >
          <h2
            id="delete-wallet-title"
            className="text-base font-semibold tracking-[-0.01em] text-slate-900"
          >
            Hapus permanen &ldquo;{deleteTarget?.name}&rdquo;?
          </h2>
          <p
            id="delete-wallet-desc"
            className="mt-2 text-sm leading-relaxed text-slate-600"
          >
            Dompet ini belum pernah digunakan pada transaksi mana pun. Data
            dompet akan dihapus permanen dan tidak dapat dipulihkan.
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
