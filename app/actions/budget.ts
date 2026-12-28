"use server";

import { revalidatePath } from "next/cache";
import { CategoryType } from "@/app/generated/prisma/enums";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getPreviousMonth } from "@/lib/budgets";
import {
  budgetInputSchema,
  copyBudgetSchema,
  type BudgetFormInput,
} from "@/lib/validations/budget";

export interface ActionResult {
  ok: boolean;
  error?: string;
  copiedCount?: number;
}

async function requireUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

export async function upsertBudgetAction(
  input: BudgetFormInput
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  const parsed = budgetInputSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: firstIssue?.message ?? "Data anggaran tidak valid.",
    };
  }

  const { categoryId, year, month, limitAmount } = parsed.data;

  try {
    const category = await prisma.category.findFirst({
      where: {
        id: categoryId,
        userId,
        type: CategoryType.EXPENSE,
      },
      select: { id: true },
    });

    if (!category) {
      return {
        ok: false,
        error: "Kategori pengeluaran tidak ditemukan.",
      };
    }

    await prisma.monthlyBudget.upsert({
      where: {
        userId_categoryId_year_month: {
          userId,
          categoryId,
          year,
          month,
        },
      },
      create: {
        userId,
        categoryId,
        year,
        month,
        limitAmount: BigInt(limitAmount),
      },
      update: {
        limitAmount: BigInt(limitAmount),
      },
    });

    revalidatePath("/");
    revalidatePath("/anggaran");
    return { ok: true };
  } catch (error) {
    console.error("Gagal menyimpan anggaran:", error);
    return {
      ok: false,
      error: "Gagal menyimpan anggaran. Silakan coba beberapa saat lagi.",
    };
  }
}

export async function deleteBudgetAction(
  budgetId: string
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  if (!budgetId) {
    return { ok: false, error: "Anggaran tidak ditemukan." };
  }

  try {
    const result = await prisma.monthlyBudget.deleteMany({
      where: { id: budgetId, userId },
    });

    if (result.count === 0) {
      return { ok: false, error: "Anggaran tidak ditemukan." };
    }

    revalidatePath("/");
    revalidatePath("/anggaran");
    return { ok: true };
  } catch (error) {
    console.error("Gagal menghapus anggaran:", error);
    return {
      ok: false,
      error: "Gagal menghapus anggaran. Silakan coba beberapa saat lagi.",
    };
  }
}

export async function copyPreviousMonthBudgetsAction(
  year: number,
  month: number
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  const parsed = copyBudgetSchema.safeParse({ year, month });
  if (!parsed.success) {
    return { ok: false, error: "Periode bulan tidak valid." };
  }

  const prev = getPreviousMonth(parsed.data.year, parsed.data.month);

  try {
    const previousBudgets = await prisma.monthlyBudget.findMany({
      where: {
        userId,
        year: prev.year,
        month: prev.month,
        category: {
          type: CategoryType.EXPENSE,
          isArchived: false,
        },
      },
      select: {
        categoryId: true,
        limitAmount: true,
      },
    });

    if (previousBudgets.length === 0) {
      return {
        ok: false,
        error: "Tidak ada anggaran di bulan sebelumnya untuk disalin.",
      };
    }

    const result = await prisma.monthlyBudget.createMany({
      data: previousBudgets.map((b) => ({
        userId,
        categoryId: b.categoryId,
        year: parsed.data.year,
        month: parsed.data.month,
        limitAmount: b.limitAmount,
      })),
      skipDuplicates: true,
    });

    revalidatePath("/");
    revalidatePath("/anggaran");
    return { ok: true, copiedCount: result.count };
  } catch (error) {
    console.error("Gagal menyalin anggaran bulan lalu:", error);
    return {
      ok: false,
      error: "Gagal menyalin anggaran. Silakan coba beberapa saat lagi.",
    };
  }
}
