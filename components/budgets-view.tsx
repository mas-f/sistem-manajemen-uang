"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  BudgetStatus,
  ExpenseCategoryOption,
  MonthlyBudgetItem,
  MonthlyBudgetsData,
} from "@/lib/budgets";
import {
  formatNumericInput,
  formatRupiah,
  parseNumericInput,
} from "@/lib/money";
import { cn } from "@/lib/utils";
import { CategoryIcon } from "@/components/category-icon";
import {
  copyPreviousMonthBudgetsAction,
  deleteBudgetAction,
  upsertBudgetAction,
} from "@/app/actions/budget";

function getProgressBarFillClass(status: BudgetStatus): string {
  if (status === "exceeded") return "bg-rose-700";
  if (status === "warning") return "bg-amber-700";
  return "bg-slate-800";
}

interface BudgetFormBodyProps {
  open: boolean;
  year: number;
  month: number;
  periodLabel: string;
  availableCategories: ExpenseCategoryOption[];
  editingBudget: MonthlyBudgetItem | null;
  onClose: () => void;
}

function BudgetFormBody({
  open,
  year,
  month,
  periodLabel,
  availableCategories,
  editingBudget,
  onClose,
}: BudgetFormBodyProps) {
  const [categoryId, setCategoryId] = useState(
    editingBudget?.categoryId ?? availableCategories[0]?.id ?? ""
  );
  const [limitDisplay, setLimitDisplay] = useState(
    editingBudget ? formatNumericInput(String(editingBudget.limitAmount)) : ""
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, startSubmit] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (!categoryId) {
      setFormError("Pilih kategori pengeluaran.");
      return;
    }

    const parsedLimit = parseNumericInput(limitDisplay);
    if (parsedLimit <= 0) {
      setFormError("Batas anggaran wajib lebih dari Rp 0.");
      return;
    }

    startSubmit(async () => {
      const result = await upsertBudgetAction({
        categoryId,
        year,
        month,
        limitAmount: parsedLimit,
      });

      if (!result.ok) {
        setFormError(result.error ?? "Gagal menyimpan anggaran.");
        return;
      }

      toast.success(
        editingBudget
          ? "Batas anggaran berhasil diperbarui."
          : "Batas anggaran berhasil ditambahkan."
      );
      onClose();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <p className="text-xs text-slate-500">Periode: {periodLabel}</p>

      {/* Kategori */}
      <div>
        <label
          htmlFor="budget-category"
          className="mb-1.5 block text-xs font-medium text-slate-700"
        >
          Kategori pengeluaran
        </label>
        {editingBudget ? (
          <div className="flex h-11 items-center gap-2.5 rounded-md border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700 md:h-10">
            <CategoryIcon name={editingBudget.categoryIcon} />
            <span className="font-medium text-slate-900">
              {editingBudget.categoryName}
            </span>
          </div>
        ) : (
          <select
            id="budget-category"
            tabIndex={open ? 0 : -1}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            required
            className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 md:h-10"
          >
            {availableCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Batas Nominal */}
      <div>
        <label
          htmlFor="budget-limit"
          className="mb-1 block text-xs font-medium text-slate-700"
        >
          Batas anggaran bulanan
        </label>
        <div className="flex items-baseline gap-2 border-b border-slate-300 pb-2 focus-within:border-slate-900">
          <span className="font-mono text-xl text-slate-400">Rp</span>
          <input
            id="budget-limit"
            type="text"
            inputMode="numeric"
            tabIndex={open ? 0 : -1}
            value={limitDisplay}
            onChange={(e) =>
              setLimitDisplay(formatNumericInput(e.target.value))
            }
            placeholder="0"
            required
            className="w-full bg-transparent font-mono text-3xl font-medium tracking-[-0.02em] tabular-nums text-slate-900 placeholder:text-slate-300 focus:outline-none"
          />
        </div>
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
            : editingBudget
              ? "Simpan perubahan"
              : "Simpan anggaran"}
        </button>
      </div>
    </form>
  );
}

export function BudgetsView({ data }: { data: MonthlyBudgetsData }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [formOpen, setFormOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<MonthlyBudgetItem | null>(
    null
  );
  const [deleteTarget, setDeleteTarget] = useState<MonthlyBudgetItem | null>(
    null
  );

  const [isCopying, startCopy] = useTransition();
  const [isDeleting, startDelete] = useTransition();
  const [isNavigating, startNavTransition] = useTransition();

  useEffect(() => {
    if (!formOpen && !deleteTarget) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (formOpen) setFormOpen(false);
      if (deleteTarget && !isDeleting) setDeleteTarget(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [formOpen, deleteTarget, isDeleting]);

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

    const params = new URLSearchParams(searchParams.toString());
    params.set("year", String(nextYear));
    params.set("month", String(nextMonth));
    startNavTransition(() => {
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    });
  }

  function openCreateModal() {
    setEditingBudget(null);
    setFormOpen(true);
  }

  function openEditModal(item: MonthlyBudgetItem) {
    setEditingBudget(item);
    setFormOpen(true);
  }

  function handleCopyPreviousMonth() {
    startCopy(async () => {
      const result = await copyPreviousMonthBudgetsAction(
        data.year,
        data.month
      );
      if (!result.ok) {
        toast.error(result.error ?? "Gagal menyalin anggaran bulan lalu.");
        return;
      }
      if ((result.copiedCount ?? 0) === 0) {
        toast.message("Semua anggaran dari bulan lalu sudah ada di bulan ini.");
      } else {
        toast.success(
          `${result.copiedCount} anggaran disalin dari ${data.previousPeriodLabel}.`
        );
      }
    });
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;

    startDelete(async () => {
      const result = await deleteBudgetAction(target.id);
      if (!result.ok) {
        toast.error(result.error ?? "Gagal menghapus anggaran.");
        return;
      }
      toast.success(`Anggaran "${target.categoryName}" dihapus.`);
      setDeleteTarget(null);
    });
  }

  const canAddMore = data.availableCategories.length > 0;
  const canCopyFromPrev =
    data.previousMonthBudgetCount > 0 && data.availableCategories.length > 0;

  const formResetKey = formOpen
    ? `${editingBudget?.id ?? "new"}-${data.year}-${data.month}`
    : "closed";

  return (
    <div className="space-y-8 md:space-y-10">
      {/* Header 1 baris */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="hidden md:block">
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-slate-900">
            Anggaran
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            {data.periodLabel} · {data.items.length} kategori dianggarkan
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
            <span className="inline-flex min-w-33 items-center justify-center gap-1.5 px-2 text-center text-xs font-medium text-slate-900">
              {isNavigating ? (
                <Loader2
                  className="size-3.5 animate-spin text-slate-500"
                  strokeWidth={1.75}
                />
              ) : null}
              <span>{data.periodLabel}</span>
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
            disabled={!canAddMore}
            onClick={openCreateModal}
            title={
              !canAddMore
                ? "Semua kategori pengeluaran sudah memiliki anggaran bulan ini"
                : undefined
            }
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md bg-slate-900 px-3.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 md:px-4"
          >
            <Plus className="size-4" strokeWidth={1.75} />
            <span className="hidden sm:inline">Atur anggaran</span>
            <span className="sm:hidden">Atur</span>
          </button>
        </div>
      </div>

      {/* Ringkasan Anggaran Bulan Ini */}
      <section aria-label="Ringkasan anggaran bulanan" className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium tracking-[0.02em] text-slate-600">
              Total batas anggaran {data.periodLabel}
            </p>
            <p className="mt-1.5 font-mono text-[clamp(1.875rem,4vw,2.5rem)] leading-[1.1] font-medium tracking-[-0.03em] tabular-nums text-slate-900">
              {formatRupiah(data.totalLimit)}
            </p>
          </div>

          {canCopyFromPrev ? (
            <button
              type="button"
              disabled={isCopying}
              onClick={handleCopyPreviousMonth}
              className="inline-flex h-9 w-fit cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Copy className="size-3.5" strokeWidth={1.5} />
              <span>
                {isCopying
                  ? "Menyalin..."
                  : `Salin dari ${data.previousPeriodLabel}`}
              </span>
            </button>
          ) : null}
        </div>

        {/* Strip Metrik Horizontal */}
        <div className="grid grid-cols-1 divide-y divide-slate-200 border-y border-slate-200 md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="py-4 md:pr-6">
            <p className="text-xs font-medium text-slate-600">
              Terpakai (kategori dianggarkan)
            </p>
            <p className="mt-1 font-mono text-xl leading-[1.2] font-medium tracking-[-0.02em] tabular-nums text-slate-900">
              {formatRupiah(data.totalSpent)}
            </p>
          </div>

          <div className="py-4 md:px-6">
            <p className="text-xs font-medium text-slate-600">
              {data.totalRemaining < 0 ? "Melebihi anggaran" : "Sisa anggaran"}
            </p>
            <p
              className={cn(
                "mt-1 font-mono text-xl leading-[1.2] font-medium tracking-[-0.02em] tabular-nums",
                data.totalRemaining < 0
                  ? "text-rose-700"
                  : data.overallStatus === "warning"
                    ? "text-amber-700"
                    : "text-slate-900"
              )}
            >
              {formatRupiah(Math.abs(data.totalRemaining))}
            </p>
          </div>

          <div className="py-4 md:pl-6">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600">
              <span>Pemakaian total</span>
              <span
                className={cn(
                  "font-mono tabular-nums",
                  data.overallStatus === "exceeded"
                    ? "text-rose-700"
                    : data.overallStatus === "warning"
                      ? "text-amber-700"
                      : "text-slate-900"
                )}
              >
                {data.overallPercentage}%
              </span>
            </div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-200",
                  getProgressBarFillClass(data.overallStatus)
                )}
                style={{
                  width: `${Math.min(data.overallPercentage, 100)}%`,
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Daftar Anggaran per Kategori */}
      <div className="relative">
        {isNavigating ? (
          <div
            role="status"
            aria-live="polite"
            className="absolute inset-0 z-10 flex items-start justify-center rounded-lg bg-slate-50/60 pt-14 backdrop-blur-[1px]"
          >
            <div className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700">
              <Loader2
                className="size-4 animate-spin text-slate-700"
                strokeWidth={1.75}
              />
              <span>Memuat anggaran...</span>
            </div>
          </div>
        ) : null}

        {data.items.length === 0 ? (
          <section className="rounded-lg border border-dashed border-slate-300 bg-white/50 p-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              Belum ada batas anggaran di {data.periodLabel}
            </p>
            <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
              Tetapkan batas pengeluaran bulanan per kategori untuk memantau
              penggunaan dana secara tenang dan terukur.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              {canAddMore ? (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800"
                >
                  <Plus className="size-4" strokeWidth={1.75} />
                  <span>Atur anggaran pertama</span>
                </button>
              ) : (
                <Link
                  href="/kategori"
                  className="inline-flex h-10 items-center rounded-md bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800"
                >
                  Kelola kategori
                </Link>
              )}

              {canCopyFromPrev ? (
                <button
                  type="button"
                  disabled={isCopying}
                  onClick={handleCopyPreviousMonth}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Copy className="size-4" strokeWidth={1.5} />
                  <span>
                    {isCopying
                      ? "Menyalin..."
                      : `Salin dari ${data.previousPeriodLabel}`}
                  </span>
                </button>
              ) : null}
            </div>
          </section>
        ) : (
          <section aria-label="Rincian anggaran per kategori" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold tracking-[-0.01em] text-slate-900">
                Rincian per kategori
              </h2>
              <span className="text-xs text-slate-500">
                Urut berdasarkan persentase tertinggi
              </span>
            </div>

            <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
              {data.items.map((item) => (
                <li
                  key={item.id}
                  className="space-y-2.5 px-4 py-4 transition-colors hover:bg-slate-50/70 sm:px-5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <CategoryIcon name={item.categoryIcon} />
                      <span className="truncate text-sm font-medium text-slate-900">
                        {item.categoryName}
                      </span>
                      {item.status === "exceeded" ? (
                        <span className="shrink-0 text-[11px] font-medium text-rose-700">
                          Lewat batas
                        </span>
                      ) : item.status === "warning" ? (
                        <span className="shrink-0 text-[11px] font-medium text-amber-700">
                          Mendekati batas
                        </span>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                      <div className="text-right font-mono text-xs tabular-nums sm:text-sm">
                        <span
                          className={cn(
                            "font-medium",
                            item.status === "exceeded"
                              ? "text-rose-700"
                              : "text-slate-900"
                          )}
                        >
                          {formatRupiah(item.spentAmount)}
                        </span>
                        <span className="text-slate-400"> / </span>
                        <span className="text-slate-600">
                          {formatRupiah(item.limitAmount)}
                        </span>
                      </div>

                      <div className="flex items-center gap-0.5 border-l border-slate-200 pl-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          aria-label={`Ubah anggaran ${item.categoryName}`}
                          title="Ubah batas anggaran"
                          className="flex size-8 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Pencil className="size-3.5" strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          aria-label={`Hapus anggaran ${item.categoryName}`}
                          title="Hapus anggaran"
                          className="flex size-8 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="size-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Progress Bar Tipis (DESIGN.md §4.4) */}
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-200",
                        getProgressBarFillClass(item.status)
                      )}
                      style={{ width: `${Math.min(item.percentage, 100)}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span
                      className={cn(
                        item.remainingAmount < 0
                          ? "font-medium text-rose-700"
                          : "text-slate-500"
                      )}
                    >
                      {item.remainingAmount < 0 ? (
                        <>
                          Melebihi{" "}
                          <span className="font-mono tabular-nums">
                            {formatRupiah(Math.abs(item.remainingAmount))}
                          </span>
                        </>
                      ) : (
                        <>
                          Sisa{" "}
                          <span className="font-mono tabular-nums">
                            {formatRupiah(item.remainingAmount)}
                          </span>
                        </>
                      )}
                    </span>

                    <span
                      className={cn(
                        "font-mono font-medium tabular-nums",
                        item.status === "exceeded"
                          ? "text-rose-700"
                          : item.status === "warning"
                            ? "text-amber-700"
                            : "text-slate-600"
                      )}
                    >
                      {item.percentage}%
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {/* Modal Tambah / Edit Anggaran */}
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
          aria-labelledby="budget-modal-title"
          className={cn(
            "relative z-10 w-full rounded-t-xl border-t border-slate-200 bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] transition-transform duration-200 ease-out md:max-w-md md:rounded-lg md:border md:p-6",
            formOpen
              ? "translate-y-0 md:scale-100"
              : "translate-y-full md:translate-y-0 md:scale-[0.98]"
          )}
        >
          <div className="flex items-center justify-between pb-4">
            <h2
              id="budget-modal-title"
              className="text-base font-semibold tracking-[-0.01em] text-slate-900"
            >
              {editingBudget ? "Ubah batas anggaran" : "Atur batas anggaran"}
            </h2>
            <button
              type="button"
              tabIndex={formOpen ? 0 : -1}
              onClick={() => setFormOpen(false)}
              aria-label="Tutup form anggaran"
              className="flex size-9 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="size-4" strokeWidth={1.5} />
            </button>
          </div>

          <BudgetFormBody
            key={formResetKey}
            open={formOpen}
            year={data.year}
            month={data.month}
            periodLabel={data.periodLabel}
            availableCategories={data.availableCategories}
            editingBudget={editingBudget}
            onClose={() => setFormOpen(false)}
          />
        </div>
      </div>

      {/* Dialog Konfirmasi Hapus Anggaran */}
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
            if (!isDeleting) setDeleteTarget(null);
          }}
          className="fixed inset-0 bg-slate-900/20"
        />
        <div
          role="alertdialog"
          aria-modal={Boolean(deleteTarget)}
          aria-labelledby="delete-budget-title"
          aria-describedby="delete-budget-desc"
          className={cn(
            "relative z-10 w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 transition-transform duration-150 ease-out",
            deleteTarget ? "scale-100" : "scale-[0.98]"
          )}
        >
          <h2
            id="delete-budget-title"
            className="text-base font-semibold tracking-[-0.01em] text-slate-900"
          >
            Hapus anggaran &ldquo;{deleteTarget?.categoryName}&rdquo;?
          </h2>
          <p
            id="delete-budget-desc"
            className="mt-2 text-sm leading-relaxed text-slate-600"
          >
            Batas anggaran untuk kategori ini di {data.periodLabel} akan
            dihapus. Riwayat transaksi Anda tidak akan terpengaruh.
          </p>

          <div className="mt-6 flex items-center justify-end gap-2">
            <button
              type="button"
              tabIndex={deleteTarget ? 0 : -1}
              disabled={isDeleting}
              onClick={() => setDeleteTarget(null)}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Batal
            </button>
            <button
              type="button"
              tabIndex={deleteTarget ? 0 : -1}
              disabled={isDeleting}
              onClick={handleConfirmDelete}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md bg-rose-700 px-4 text-sm font-medium text-white transition-colors hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isDeleting ? "Menghapus..." : "Ya, hapus"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
