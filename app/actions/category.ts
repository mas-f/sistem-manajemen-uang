"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  categoryInputSchema,
  type CategoryFormInput,
} from "@/lib/validations/category";

export interface ActionResult {
  ok: boolean;
  error?: string;
}

async function requireUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

function revalidateAllCategoryPaths() {
  revalidatePath("/");
  revalidatePath("/kategori");
  revalidatePath("/riwayat");
  revalidatePath("/dompet");
  revalidatePath("/anggaran");
}

export async function createCategoryAction(
  input: CategoryFormInput
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  const parsed = categoryInputSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: firstIssue?.message ?? "Data kategori tidak valid.",
    };
  }

  const { name, type, icon } = parsed.data;

  try {
    const duplicate = await prisma.category.findFirst({
      where: {
        userId,
        type,
        name: { equals: name, mode: "insensitive" },
      },
      select: { id: true, isArchived: true },
    });

    if (duplicate) {
      return {
        ok: false,
        error: duplicate.isArchived
          ? `Kategori "${name}" sudah ada di arsip. Pulihkan dari daftar arsip.`
          : `Kategori "${name}" sudah ada.`,
      };
    }

    await prisma.category.create({
      data: {
        userId,
        name,
        type,
        icon,
        isDefault: false,
      },
    });

    revalidateAllCategoryPaths();
    return { ok: true };
  } catch (error) {
    console.error("Gagal membuat kategori:", error);
    return {
      ok: false,
      error: "Gagal menyimpan kategori. Silakan coba beberapa saat lagi.",
    };
  }
}

export async function updateCategoryAction(
  categoryId: string,
  input: CategoryFormInput
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  if (!categoryId) {
    return { ok: false, error: "Kategori tidak ditemukan." };
  }

  const parsed = categoryInputSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: firstIssue?.message ?? "Data kategori tidak valid.",
    };
  }

  const { name, type, icon } = parsed.data;

  try {
    const existing = await prisma.category.findFirst({
      where: { id: categoryId, userId },
      select: {
        id: true,
        type: true,
        _count: {
          select: {
            transactions: true,
            monthlyBudgets: true,
            recurringRules: true,
          },
        },
      },
    });

    if (!existing) {
      return { ok: false, error: "Kategori tidak ditemukan." };
    }

    const totalUsage =
      existing._count.transactions +
      existing._count.monthlyBudgets +
      existing._count.recurringRules;

    if (existing.type !== type && totalUsage > 0) {
      return {
        ok: false,
        error:
          "Jenis kategori tidak dapat diubah karena sudah digunakan pada transaksi atau anggaran.",
      };
    }

    const duplicate = await prisma.category.findFirst({
      where: {
        userId,
        type,
        id: { not: categoryId },
        name: { equals: name, mode: "insensitive" },
      },
      select: { id: true },
    });

    if (duplicate) {
      return {
        ok: false,
        error: `Kategori "${name}" sudah digunakan.`,
      };
    }

    await prisma.category.updateMany({
      where: { id: categoryId, userId },
      data: { name, type, icon },
    });

    revalidateAllCategoryPaths();
    return { ok: true };
  } catch (error) {
    console.error("Gagal memperbarui kategori:", error);
    return {
      ok: false,
      error: "Gagal memperbarui kategori. Silakan coba beberapa saat lagi.",
    };
  }
}

export async function archiveCategoryAction(
  categoryId: string
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  try {
    const result = await prisma.category.updateMany({
      where: { id: categoryId, userId, isArchived: false },
      data: { isArchived: true },
    });

    if (result.count === 0) {
      return { ok: false, error: "Kategori tidak ditemukan." };
    }

    revalidateAllCategoryPaths();
    return { ok: true };
  } catch (error) {
    console.error("Gagal mengarsipkan kategori:", error);
    return {
      ok: false,
      error: "Gagal mengarsipkan kategori. Silakan coba beberapa saat lagi.",
    };
  }
}

export async function restoreCategoryAction(
  categoryId: string
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  try {
    const result = await prisma.category.updateMany({
      where: { id: categoryId, userId, isArchived: true },
      data: { isArchived: false },
    });

    if (result.count === 0) {
      return { ok: false, error: "Kategori tidak ditemukan." };
    }

    revalidateAllCategoryPaths();
    return { ok: true };
  } catch (error) {
    console.error("Gagal memulihkan kategori:", error);
    return {
      ok: false,
      error: "Gagal memulihkan kategori. Silakan coba beberapa saat lagi.",
    };
  }
}

export async function deleteCategoryAction(
  categoryId: string
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  if (!categoryId) {
    return { ok: false, error: "Kategori tidak ditemukan." };
  }

  try {
    const category = await prisma.category.findFirst({
      where: { id: categoryId, userId },
      select: {
        id: true,
        _count: {
          select: {
            transactions: true,
            monthlyBudgets: true,
            recurringRules: true,
          },
        },
      },
    });

    if (!category) {
      return { ok: false, error: "Kategori tidak ditemukan." };
    }

    const totalUsage =
      category._count.transactions +
      category._count.monthlyBudgets +
      category._count.recurringRules;

    if (totalUsage > 0) {
      return {
        ok: false,
        error:
          "Kategori yang sudah digunakan pada transaksi, anggaran, atau jadwal berulang tidak dapat dihapus permanen. Gunakan fitur arsip.",
      };
    }

    await prisma.category.deleteMany({
      where: { id: categoryId, userId },
    });

    revalidateAllCategoryPaths();
    return { ok: true };
  } catch (error) {
    console.error("Gagal menghapus kategori:", error);
    return {
      ok: false,
      error:
        "Kategori tidak dapat dihapus karena masih terhubung dengan data lain. Gunakan fitur arsip.",
    };
  }
}
