"use server";

import { revalidatePath } from "next/cache";
import { CategoryType, TransactionType } from "@/app/generated/prisma/enums";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getJakartaDateKey } from "@/lib/date";
import {
  addRecurrenceInterval,
  jakartaNoonDate,
} from "@/lib/recurring";
import {
  recurringRuleInputSchema,
  type RecurringRuleFormInput,
} from "@/lib/validations/recurring";

export interface ActionResult {
  ok: boolean;
  error?: string;
}

async function requireUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

function revalidateRecurringPaths() {
  revalidatePath("/");
  revalidatePath("/berulang");
  revalidatePath("/riwayat");
  revalidatePath("/dompet");
  revalidatePath("/anggaran");
}

async function validateOwnedRelations(
  userId: string,
  params: {
    type: TransactionType;
    walletId: string;
    destinationWalletId: string | null;
    categoryId: string | null;
  }
): Promise<string | null> {
  const sourceWallet = await prisma.wallet.findFirst({
    where: { id: params.walletId, userId },
    select: { id: true },
  });
  if (!sourceWallet) {
    return "Dompet yang dipilih tidak ditemukan.";
  }

  if (params.type === TransactionType.TRANSFER) {
    if (!params.destinationWalletId) {
      return "Pilih dompet tujuan transfer.";
    }
    const destWallet = await prisma.wallet.findFirst({
      where: { id: params.destinationWalletId, userId },
      select: { id: true },
    });
    if (!destWallet) {
      return "Dompet tujuan tidak ditemukan.";
    }
    return null;
  }

  if (!params.categoryId) {
    return "Pilih kategori transaksi.";
  }

  const expectedCategoryType =
    params.type === TransactionType.INCOME
      ? CategoryType.INCOME
      : CategoryType.EXPENSE;

  const category = await prisma.category.findFirst({
    where: {
      id: params.categoryId,
      userId,
      type: expectedCategoryType,
    },
    select: { id: true },
  });

  if (!category) {
    return "Kategori tidak sesuai dengan jenis transaksi.";
  }

  return null;
}

export async function createRecurringRuleAction(
  input: RecurringRuleFormInput
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  const parsed = recurringRuleInputSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: firstIssue?.message ?? "Data jadwal tidak valid.",
    };
  }

  const data = parsed.data;
  const isTransfer = data.type === TransactionType.TRANSFER;

  const relationError = await validateOwnedRelations(userId, {
    type: data.type,
    walletId: data.walletId,
    destinationWalletId: isTransfer ? data.destinationWalletId : null,
    categoryId: isTransfer ? null : data.categoryId,
  });

  if (relationError) {
    return { ok: false, error: relationError };
  }

  const startDateObj = jakartaNoonDate(data.startDate);

  try {
    await prisma.recurringRule.create({
      data: {
        userId,
        title: data.title,
        type: data.type,
        amount: BigInt(data.amount),
        adminFee: BigInt(isTransfer ? data.adminFee : 0),
        walletId: data.walletId,
        destinationWalletId: isTransfer ? data.destinationWalletId : null,
        categoryId: isTransfer ? null : data.categoryId,
        frequency: data.frequency,
        interval: data.interval,
        startDate: startDateObj,
        nextRunDate: startDateObj,
        endDate: data.endDate ? jakartaNoonDate(data.endDate) : null,
        isActive: true,
        note: data.note,
      },
    });

    revalidateRecurringPaths();
    return { ok: true };
  } catch (error) {
    console.error("Gagal membuat jadwal berulang:", error);
    return {
      ok: false,
      error: "Gagal menyimpan jadwal berulang. Silakan coba lagi.",
    };
  }
}

export async function updateRecurringRuleAction(
  ruleId: string,
  input: RecurringRuleFormInput
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  if (!ruleId) {
    return { ok: false, error: "Jadwal tidak ditemukan." };
  }

  const existing = await prisma.recurringRule.findFirst({
    where: { id: ruleId, userId },
    select: { id: true, startDate: true, nextRunDate: true },
  });

  if (!existing) {
    return { ok: false, error: "Jadwal tidak ditemukan." };
  }

  const parsed = recurringRuleInputSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: firstIssue?.message ?? "Data jadwal tidak valid.",
    };
  }

  const data = parsed.data;
  const isTransfer = data.type === TransactionType.TRANSFER;

  const relationError = await validateOwnedRelations(userId, {
    type: data.type,
    walletId: data.walletId,
    destinationWalletId: isTransfer ? data.destinationWalletId : null,
    categoryId: isTransfer ? null : data.categoryId,
  });

  if (relationError) {
    return { ok: false, error: relationError };
  }

  const existingStartKey = getJakartaDateKey(existing.startDate);
  const nextStartObj = jakartaNoonDate(data.startDate);
  const nextRunDateObj =
    data.startDate !== existingStartKey ? nextStartObj : existing.nextRunDate;

  try {
    await prisma.recurringRule.updateMany({
      where: { id: ruleId, userId },
      data: {
        title: data.title,
        type: data.type,
        amount: BigInt(data.amount),
        adminFee: BigInt(isTransfer ? data.adminFee : 0),
        walletId: data.walletId,
        destinationWalletId: isTransfer ? data.destinationWalletId : null,
        categoryId: isTransfer ? null : data.categoryId,
        frequency: data.frequency,
        interval: data.interval,
        startDate: nextStartObj,
        nextRunDate: nextRunDateObj,
        endDate: data.endDate ? jakartaNoonDate(data.endDate) : null,
        note: data.note,
      },
    });

    revalidateRecurringPaths();
    return { ok: true };
  } catch (error) {
    console.error("Gagal memperbarui jadwal berulang:", error);
    return {
      ok: false,
      error: "Gagal memperbarui jadwal berulang. Silakan coba lagi.",
    };
  }
}

export async function toggleRecurringRuleAction(
  ruleId: string,
  isActive: boolean
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  try {
    const result = await prisma.recurringRule.updateMany({
      where: { id: ruleId, userId },
      data: { isActive },
    });

    if (result.count === 0) {
      return { ok: false, error: "Jadwal tidak ditemukan." };
    }

    revalidateRecurringPaths();
    return { ok: true };
  } catch (error) {
    console.error("Gagal mengubah status jadwal berulang:", error);
    return {
      ok: false,
      error: "Gagal mengubah status jadwal. Silakan coba lagi.",
    };
  }
}

export async function runRecurringRuleNowAction(
  ruleId: string
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const rule = await tx.recurringRule.findFirst({
        where: { id: ruleId, userId },
      });

      if (!rule) {
        return { ok: false, error: "Jadwal tidak ditemukan." };
      }

      const occurrenceKey = getJakartaDateKey(rule.nextRunDate);
      const occurrenceDate = jakartaNoonDate(occurrenceKey);
      const nextKey = addRecurrenceInterval(
        occurrenceKey,
        rule.frequency,
        rule.interval
      );
      const endDateKey = rule.endDate ? getJakartaDateKey(rule.endDate) : null;
      const shouldDeactivate = Boolean(endDateKey && nextKey > endDateKey);

      await tx.transaction.createMany({
        data: [
          {
            userId: rule.userId,
            type: rule.type,
            amount: rule.amount,
            adminFee:
              rule.type === TransactionType.TRANSFER
                ? rule.adminFee
                : BigInt(0),
            walletId: rule.walletId,
            destinationWalletId:
              rule.type === TransactionType.TRANSFER
                ? rule.destinationWalletId
                : null,
            categoryId:
              rule.type === TransactionType.TRANSFER ? null : rule.categoryId,
            note: rule.note ? `${rule.title} — ${rule.note}` : rule.title,
            occurredAt: occurrenceDate,
            recurringRuleId: rule.id,
            recurringOccurrenceDate: occurrenceDate,
          },
        ],
        skipDuplicates: true,
      });

      await tx.recurringRule.update({
        where: { id: rule.id },
        data: {
          nextRunDate: jakartaNoonDate(nextKey),
          ...(shouldDeactivate ? { isActive: false } : {}),
        },
      });

      return { ok: true };
    });

    if (!result.ok) return result;

    revalidateRecurringPaths();
    return { ok: true };
  } catch (error) {
    console.error("Gagal menjalankan jadwal sekarang:", error);
    return {
      ok: false,
      error: "Gagal menjalankan transaksi berulang. Silakan coba lagi.",
    };
  }
}

export async function deleteRecurringRuleAction(
  ruleId: string
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  try {
    const result = await prisma.recurringRule.deleteMany({
      where: { id: ruleId, userId },
    });

    if (result.count === 0) {
      return { ok: false, error: "Jadwal tidak ditemukan." };
    }

    revalidateRecurringPaths();
    return { ok: true };
  } catch (error) {
    console.error("Gagal menghapus jadwal berulang:", error);
    return {
      ok: false,
      error: "Gagal menghapus jadwal berulang. Silakan coba lagi.",
    };
  }
}
