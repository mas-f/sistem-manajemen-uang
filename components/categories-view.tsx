"use client";

import { useEffect, useState, useTransition } from "react";
import {
  Archive,
  ArchiveRestore,
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { CategoryType } from "@/app/generated/prisma/enums";
import type { CategoriesOverview, CategoryItem } from "@/lib/categories";
import {
  CATEGORY_ICON_KEYS,
  type CategoryIconKey,
} from "@/lib/validations/category";
import { cn } from "@/lib/utils";
import { CategoryIcon } from "@/components/category-icon";
import {
  archiveCategoryAction,
  createCategoryAction,
  deleteCategoryAction,
  restoreCategoryAction,
  updateCategoryAction,
} from "@/app/actions/category";

const TYPE_OPTIONS: Array<{ type: CategoryType; label: string }> = [
  { type: "EXPENSE", label: "Pengeluaran" },
  { type: "INCOME", label: "Pemasukan" },
];

interface CategoryFormBodyProps {
  open: boolean;
  defaultType: CategoryType;
  editingCategory: CategoryItem | null;
  onClose: () => void;
}

function CategoryFormBody({
  open,
  defaultType,
  editingCategory,
  onClose,
}: CategoryFormBodyProps) {
  const initialIcon: CategoryIconKey = CATEGORY_ICON_KEYS.includes(
    editingCategory?.icon as CategoryIconKey
  )
    ? (editingCategory?.icon as CategoryIconKey)
    : "tag";

  const [type, setType] = useState<CategoryType>(
    editingCategory?.type ?? defaultType
  );
  const [name, setName] = useState(editingCategory?.name ?? "");
  const [icon, setIcon] = useState<CategoryIconKey>(initialIcon);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, startSubmit] = useTransition();

  const canChangeType = editingCategory ? editingCategory.canChangeType : true;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError("Nama kategori wajib diisi.");
      return;
    }

    const payload = {
      name: trimmedName,
      type,
      icon,
    };

    startSubmit(async () => {
      const result = editingCategory
        ? await updateCategoryAction(editingCategory.id, payload)
        : await createCategoryAction(payload);

      if (!result.ok) {
        setFormError(result.error ?? "Gagal menyimpan kategori.");
        return;
      }

      toast.success(
        editingCategory
          ? "Kategori berhasil diperbarui."
          : "Kategori baru berhasil ditambahkan."
      );
      onClose();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Segmented Control Jenis Kategori */}
      <div>
        <label className="mb-1.5 block text-xs font-medium text-slate-700">
          Jenis kategori
        </label>
        <div className="grid grid-cols-2 gap-1 rounded-md bg-slate-100 p-1">
          {TYPE_OPTIONS.map((option) => {
            const active = type === option.type;
            return (
              <button
                key={option.type}
                type="button"
                tabIndex={open ? 0 : -1}
                disabled={!canChangeType}
                onClick={() => setType(option.type)}
                className={cn(
                  "h-9 cursor-pointer rounded-[4px] text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                  active
                    ? "border border-slate-200/80 bg-white text-slate-900"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        {!canChangeType ? (
          <p className="mt-1.5 text-xs text-slate-500">
            Jenis kategori dikunci karena sudah digunakan pada transaksi atau
            anggaran.
          </p>
        ) : null}
      </div>

      {/* Nama Kategori */}
      <div>
        <label
          htmlFor="category-name"
          className="mb-1.5 block text-xs font-medium text-slate-700"
        >
          Nama kategori
        </label>
        <input
          id="category-name"
          type="text"
          tabIndex={open ? 0 : -1}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={
            type === "EXPENSE"
              ? "Contoh: Kopi, Parkir, Langganan"
              : "Contoh: Dividen, Komisi, Hadiah"
          }
          maxLength={50}
          required
          className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 md:h-10"
        />
      </div>

      {/* Pemilih Ikon Monokrom */}
      <div>
        <label className="mb-1.5 block text-xs font-medium text-slate-700">
          Ikon
        </label>
        <div className="grid grid-cols-6 gap-1.5">
          {CATEGORY_ICON_KEYS.map((iconKey) => {
            const selected = icon === iconKey;
            return (
              <button
                key={iconKey}
                type="button"
                tabIndex={open ? 0 : -1}
                onClick={() => setIcon(iconKey)}
                aria-label={`Pilih ikon ${iconKey}`}
                aria-pressed={selected}
                className={cn(
                  "flex h-10 cursor-pointer items-center justify-center rounded-md border transition-colors",
                  selected
                    ? "border-slate-900 bg-slate-100 text-slate-900"
                    : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-900"
                )}
              >
                <CategoryIcon name={iconKey} className="size-4" />
              </button>
            );
          })}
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
            : editingCategory
              ? "Simpan perubahan"
              : "Simpan kategori"}
        </button>
      </div>
    </form>
  );
}

export function CategoriesView({
  overview,
}: {
  overview: CategoriesOverview;
}) {
  const [activeTab, setActiveTab] = useState<CategoryType>("EXPENSE");
  const [formOpen, setFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryItem | null>(
    null
  );
  const [archiveTarget, setArchiveTarget] = useState<CategoryItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CategoryItem | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [isMutating, startMutate] = useTransition();

  useEffect(() => {
    if (!formOpen && !archiveTarget && !deleteTarget) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (formOpen) setFormOpen(false);
      if (archiveTarget && !isMutating) setArchiveTarget(null);
      if (deleteTarget && !isMutating) setDeleteTarget(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [formOpen, archiveTarget, deleteTarget, isMutating]);

  function openCreateModal() {
    setEditingCategory(null);
    setFormOpen(true);
  }

  function openEditModal(category: CategoryItem) {
    setEditingCategory(category);
    setFormOpen(true);
  }

  function handleConfirmArchive() {
    if (!archiveTarget) return;
    const target = archiveTarget;

    startMutate(async () => {
      const result = await archiveCategoryAction(target.id);
      if (!result.ok) {
        toast.error(result.error ?? "Gagal mengarsipkan kategori.");
        return;
      }
      toast.success(`Kategori "${target.name}" diarsipkan.`);
      setArchiveTarget(null);
    });
  }

  function handleRestore(category: CategoryItem) {
    startMutate(async () => {
      const result = await restoreCategoryAction(category.id);
      if (!result.ok) {
        toast.error(result.error ?? "Gagal memulihkan kategori.");
        return;
      }
      toast.success(`Kategori "${category.name}" dipulihkan.`);
    });
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;

    startMutate(async () => {
      const result = await deleteCategoryAction(target.id);
      if (!result.ok) {
        toast.error(result.error ?? "Gagal menghapus kategori.");
        return;
      }
      toast.success(`Kategori "${target.name}" dihapus permanen.`);
      setDeleteTarget(null);
    });
  }

  const visibleList =
    activeTab === "EXPENSE"
      ? overview.expenseCategories
      : overview.incomeCategories;

  const formResetKey = formOpen
    ? `${editingCategory?.id ?? "new"}-${activeTab}`
    : "closed";

  return (
    <div className="space-y-8">
      {/* Header 1 baris */}
      <div className="flex items-end justify-between gap-4">
        <div className="hidden md:block">
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-slate-900">
            Kategori
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            {overview.expenseCategories.length} pengeluaran ·{" "}
            {overview.incomeCategories.length} pemasukan
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-md bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 md:h-10 md:w-auto"
        >
          <Plus className="size-4" strokeWidth={1.75} />
          <span>Tambah kategori</span>
        </button>
      </div>

      {/* Tab Pengeluaran / Pemasukan */}
      <div className="inline-grid w-full grid-cols-2 gap-1 rounded-md bg-slate-100 p-1 sm:w-72">
        {TYPE_OPTIONS.map((tab) => {
          const active = activeTab === tab.type;
          const count =
            tab.type === "EXPENSE"
              ? overview.expenseCategories.length
              : overview.incomeCategories.length;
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
              {tab.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Daftar Kategori Aktif */}
      {visibleList.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white/50 p-10 text-center">
          <p className="text-sm font-medium text-slate-900">
            Belum ada kategori{" "}
            {activeTab === "EXPENSE" ? "pengeluaran" : "pemasukan"}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
            Tambahkan kategori agar setiap catatan transaksi lebih mudah
            dikelompokkan dan dianalisis.
          </p>
          <div className="mt-5">
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800"
            >
              <Plus className="size-4" strokeWidth={1.75} />
              <span>Tambah kategori</span>
            </button>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {visibleList.map((category) => {
            const metaParts: string[] = [];
            if (category.isDefault) metaParts.push("Bawaan");
            if (category.transactionCount > 0) {
              metaParts.push(`${category.transactionCount} transaksi`);
            } else {
              metaParts.push("Belum ada transaksi");
            }

            return (
              <li
                key={category.id}
                className="flex min-h-[56px] items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-slate-50 md:h-[54px]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <CategoryIcon name={category.icon} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {category.name}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {metaParts.join(" · ")}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(category)}
                    aria-label={`Ubah kategori ${category.name}`}
                    title="Ubah kategori"
                    className="flex size-9 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                  >
                    <Pencil className="size-4" strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setArchiveTarget(category)}
                    aria-label={`Arsipkan kategori ${category.name}`}
                    title="Arsipkan kategori"
                    className="flex size-9 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                  >
                    <Archive className="size-4" strokeWidth={1.5} />
                  </button>
                  {category.canDelete ? (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(category)}
                      aria-label={`Hapus permanen kategori ${category.name}`}
                      title="Hapus permanen (belum dipakai)"
                      className="flex size-9 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="size-4" strokeWidth={1.5} />
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Daftar Kategori Diarsipkan */}
      {overview.archivedCategories.length > 0 ? (
        <section className="border-t border-slate-200 pt-6">
          <button
            type="button"
            onClick={() => setShowArchived((prev) => !prev)}
            className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900"
          >
            <span>
              Kategori diarsipkan ({overview.archivedCategories.length})
            </span>
            {showArchived ? (
              <ChevronUp className="size-3.5" strokeWidth={1.5} />
            ) : (
              <ChevronDown className="size-3.5" strokeWidth={1.5} />
            )}
          </button>

          {showArchived ? (
            <ul className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
              {overview.archivedCategories.map((category) => (
                <li
                  key={category.id}
                  className="flex min-h-[56px] items-center justify-between gap-4 px-4 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <CategoryIcon name={category.icon} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-600">
                        {category.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {category.type === "EXPENSE"
                          ? "Pengeluaran"
                          : "Pemasukan"}
                        {category.transactionCount > 0
                          ? ` · ${category.transactionCount} transaksi`
                          : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => handleRestore(category)}
                      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <ArchiveRestore className="size-3.5" strokeWidth={1.5} />
                      <span>Pulihkan</span>
                    </button>
                    {category.canDelete ? (
                      <button
                        type="button"
                        disabled={isMutating}
                        onClick={() => setDeleteTarget(category)}
                        aria-label={`Hapus permanen kategori ${category.name}`}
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

      {/* Modal Tambah / Edit Kategori */}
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
          aria-labelledby="category-modal-title"
          className={cn(
            "relative z-10 w-full rounded-t-xl border-t border-slate-200 bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] transition-transform duration-200 ease-out md:max-w-md md:rounded-lg md:border md:p-6",
            formOpen
              ? "translate-y-0 md:scale-100"
              : "translate-y-full md:translate-y-0 md:scale-[0.98]"
          )}
        >
          <div className="flex items-center justify-between pb-4">
            <h2
              id="category-modal-title"
              className="text-base font-semibold tracking-[-0.01em] text-slate-900"
            >
              {editingCategory ? "Ubah kategori" : "Tambah kategori"}
            </h2>
            <button
              type="button"
              tabIndex={formOpen ? 0 : -1}
              onClick={() => setFormOpen(false)}
              aria-label="Tutup form kategori"
              className="flex size-9 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="size-4" strokeWidth={1.5} />
            </button>
          </div>

          <CategoryFormBody
            key={formResetKey}
            open={formOpen}
            defaultType={activeTab}
            editingCategory={editingCategory}
            onClose={() => setFormOpen(false)}
          />
        </div>
      </div>

      {/* Dialog Konfirmasi Arsip */}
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
          aria-labelledby="archive-cat-title"
          aria-describedby="archive-cat-desc"
          className={cn(
            "relative z-10 w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 transition-transform duration-150 ease-out",
            archiveTarget ? "scale-100" : "scale-[0.98]"
          )}
        >
          <h2
            id="archive-cat-title"
            className="text-base font-semibold tracking-[-0.01em] text-slate-900"
          >
            Arsipkan kategori &ldquo;{archiveTarget?.name}&rdquo;?
          </h2>
          <p
            id="archive-cat-desc"
            className="mt-2 text-sm leading-relaxed text-slate-600"
          >
            Kategori yang diarsipkan tidak muncul di pilihan saat mencatat
            transaksi baru, namun transaksi lama tetap tercatat rapi dan bisa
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
          aria-labelledby="delete-cat-title"
          aria-describedby="delete-cat-desc"
          className={cn(
            "relative z-10 w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 transition-transform duration-150 ease-out",
            deleteTarget ? "scale-100" : "scale-[0.98]"
          )}
        >
          <h2
            id="delete-cat-title"
            className="text-base font-semibold tracking-[-0.01em] text-slate-900"
          >
            Hapus permanen &ldquo;{deleteTarget?.name}&rdquo;?
          </h2>
          <p
            id="delete-cat-desc"
            className="mt-2 text-sm leading-relaxed text-slate-600"
          >
            Kategori ini belum pernah digunakan pada transaksi atau anggaran
            mana pun. Data akan dihapus permanen.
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
