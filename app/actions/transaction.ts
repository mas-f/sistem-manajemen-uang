"use server";

import { revalidatePath } from "next/cache";
import { CategoryType, TransactionType } from "@/app/generated/prisma/enums";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getJakartaDateKey } from "@/lib/date";
import {
  deleteReceiptBlobSafely,
  isOwnedReceiptBlobUrl,
} from "@/lib/blob";
import {
  transactionInputSchema,
  type TransactionFormInput,
} from "@/lib/validations/transaction";

export interface ActionResult {
  ok: boolean;
  error?: string;
}

async function requireUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

/**
 * Konversi tanggal input YYYY-MM-DD (WIB) menjadi Date UTC yang aman.
 * Jika sama dengan hari ini (WIB), gunakan waktu sekarang agar urutan transaksi hari ini kronologis.
 * Jika tanggal lain, gunakan 12:00:00+07:00 agar tidak pernah bergeser hari saat konversi UTC.
 */
function parseJakartaDateInput(dateStr: string): Date {
  const now = new Date();
  if (dateStr === getJakartaDateKey(now)) {
    return now;
  }
  return new Date(`${dateStr}T12:00:00+07:00`);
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

export async function createTransactionAction(
  input: TransactionFormInput
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  const parsed = transactionInputSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: firstIssue?.message ?? "Data transaksi tidak valid.",
    };
  }

  const data = parsed.data;
  const isTransfer = data.type === TransactionType.TRANSFER;

  if (data.receiptUrl && !isOwnedReceiptBlobUrl(data.receiptUrl, userId)) {
    return { ok: false, error: "URL bukti transaksi tidak valid." };
  }

  const relationError = await validateOwnedRelations(userId, {
    type: data.type,
    walletId: data.walletId,
    destinationWalletId: isTransfer ? data.destinationWalletId : null,
    categoryId: isTransfer ? null : data.categoryId,
  });

  if (relationError) {
    return { ok: false, error: relationError };
  }

  try {
    await prisma.transaction.create({
      data: {
        userId,
        type: data.type,
        amount: BigInt(data.amount),
        adminFee: BigInt(isTransfer ? data.adminFee : 0),
        walletId: data.walletId,
        destinationWalletId: isTransfer ? data.destinationWalletId : null,
        categoryId: isTransfer ? null : data.categoryId,
        note: data.note,
        receiptUrl: data.receiptUrl,
        occurredAt: parseJakartaDateInput(data.occurredAt),
      },
    });

    revalidatePath("/");
    revalidatePath("/riwayat");
    revalidatePath("/dompet");
    revalidatePath("/anggaran");
    return { ok: true };
  } catch (error) {
    console.error("Gagal mencatat transaksi:", error);
    return {
      ok: false,
      error: "Gagal menyimpan transaksi. Silakan coba beberapa saat lagi.",
    };
  }
}

export async function updateTransactionAction(
  transactionId: string,
  input: TransactionFormInput
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  if (!transactionId) {
    return { ok: false, error: "Transaksi tidak ditemukan." };
  }

  const existing = await prisma.transaction.findFirst({
    where: { id: transactionId, userId },
    select: { id: true, occurredAt: true, receiptUrl: true },
  });

  if (!existing) {
    return { ok: false, error: "Transaksi tidak ditemukan." };
  }

  const parsed = transactionInputSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: firstIssue?.message ?? "Data transaksi tidak valid.",
    };
  }

  const data = parsed.data;
  const isTransfer = data.type === TransactionType.TRANSFER;

  if (data.receiptUrl && !isOwnedReceiptBlobUrl(data.receiptUrl, userId)) {
    return { ok: false, error: "URL bukti transaksi tidak valid." };
  }

  const relationError = await validateOwnedRelations(userId, {
    type: data.type,
    walletId: data.walletId,
    destinationWalletId: isTransfer ? data.destinationWalletId : null,
    categoryId: isTransfer ? null : data.categoryId,
  });

  if (relationError) {
    return { ok: false, error: relationError };
  }

  // Jika tanggal (YYYY-MM-DD WIB) tidak berubah, pertahankan jam asli transaksi
  const existingDateKey = getJakartaDateKey(existing.occurredAt);
  const occurredAt =
    data.occurredAt === existingDateKey
      ? existing.occurredAt
      : parseJakartaDateInput(data.occurredAt);

  try {
    await prisma.transaction.updateMany({
      where: { id: transactionId, userId },
      data: {
        type: data.type,
        amount: BigInt(data.amount),
        adminFee: BigInt(isTransfer ? data.adminFee : 0),
        walletId: data.walletId,
        destinationWalletId: isTransfer ? data.destinationWalletId : null,
        categoryId: isTransfer ? null : data.categoryId,
        note: data.note,
        receiptUrl: data.receiptUrl,
        occurredAt,
      },
    });

    // Hapus file bukti lama di Vercel Blob jika diganti atau dihapus
    if (existing.receiptUrl && existing.receiptUrl !== data.receiptUrl) {
      await deleteReceiptBlobSafely(existing.receiptUrl, userId);
    }

    revalidatePath("/");
    revalidatePath("/riwayat");
    revalidatePath("/dompet");
    revalidatePath("/anggaran");
    return { ok: true };
  } catch (error) {
    console.error("Gagal memperbarui transaksi:", error);
    return {
      ok: false,
      error: "Gagal memperbarui transaksi. Silakan coba beberapa saat lagi.",
    };
  }
}

export async function deleteTransactionAction(
  transactionId: string
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  if (!transactionId) {
    return { ok: false, error: "Transaksi tidak ditemukan." };
  }

  try {
    const existing = await prisma.transaction.findFirst({
      where: { id: transactionId, userId },
      select: { id: true, receiptUrl: true },
    });

    if (!existing) {
      return { ok: false, error: "Transaksi tidak ditemukan." };
    }

    await prisma.transaction.deleteMany({
      where: { id: transactionId, userId },
    });

    if (existing.receiptUrl) {
      await deleteReceiptBlobSafely(existing.receiptUrl, userId);
    }

    revalidatePath("/");
    revalidatePath("/riwayat");
    revalidatePath("/dompet");
    revalidatePath("/anggaran");
    return { ok: true };
  } catch (error) {
    console.error("Gagal menghapus transaksi:", error);
    return {
      ok: false,
      error: "Gagal menghapus transaksi. Silakan coba beberapa saat lagi.",
    };
  }
}
