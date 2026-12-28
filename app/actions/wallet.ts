"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  walletInputSchema,
  type WalletFormInput,
} from "@/lib/validations/wallet";

export interface ActionResult {
  ok: boolean;
  error?: string;
}

async function requireUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

export async function createWalletAction(
  input: WalletFormInput
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  const parsed = walletInputSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: firstIssue?.message ?? "Data dompet tidak valid.",
    };
  }

  const { name, type, institution, initialBalance } = parsed.data;

  try {
    const lastWallet = await prisma.wallet.findFirst({
      where: { userId },
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    });

    await prisma.wallet.create({
      data: {
        userId,
        name,
        type,
        institution: type === "CASH" ? null : institution,
        initialBalance: BigInt(initialBalance),
        sortOrder: (lastWallet?.sortOrder ?? -1) + 1,
      },
    });

    revalidatePath("/");
    revalidatePath("/dompet");
    return { ok: true };
  } catch (error) {
    console.error("Gagal membuat dompet:", error);
    return {
      ok: false,
      error: "Gagal menyimpan dompet. Silakan coba beberapa saat lagi.",
    };
  }
}

export async function updateWalletAction(
  walletId: string,
  input: WalletFormInput
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  if (!walletId) {
    return { ok: false, error: "Dompet tidak ditemukan." };
  }

  const parsed = walletInputSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: firstIssue?.message ?? "Data dompet tidak valid.",
    };
  }

  const { name, type, institution, initialBalance } = parsed.data;

  try {
    const result = await prisma.wallet.updateMany({
      where: { id: walletId, userId },
      data: {
        name,
        type,
        institution: type === "CASH" ? null : institution,
        initialBalance: BigInt(initialBalance),
      },
    });

    if (result.count === 0) {
      return { ok: false, error: "Dompet tidak ditemukan." };
    }

    revalidatePath("/");
    revalidatePath("/dompet");
    return { ok: true };
  } catch (error) {
    console.error("Gagal memperbarui dompet:", error);
    return {
      ok: false,
      error: "Gagal memperbarui dompet. Silakan coba beberapa saat lagi.",
    };
  }
}

export async function archiveWalletAction(
  walletId: string
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  try {
    const result = await prisma.wallet.updateMany({
      where: { id: walletId, userId, isArchived: false },
      data: { isArchived: true },
    });

    if (result.count === 0) {
      return { ok: false, error: "Dompet tidak ditemukan." };
    }

    revalidatePath("/");
    revalidatePath("/dompet");
    return { ok: true };
  } catch (error) {
    console.error("Gagal mengarsipkan dompet:", error);
    return {
      ok: false,
      error: "Gagal mengarsipkan dompet. Silakan coba beberapa saat lagi.",
    };
  }
}

export async function restoreWalletAction(
  walletId: string
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  try {
    const result = await prisma.wallet.updateMany({
      where: { id: walletId, userId, isArchived: true },
      data: { isArchived: false },
    });

    if (result.count === 0) {
      return { ok: false, error: "Dompet tidak ditemukan." };
    }

    revalidatePath("/");
    revalidatePath("/dompet");
    return { ok: true };
  } catch (error) {
    console.error("Gagal memulihkan dompet:", error);
    return {
      ok: false,
      error: "Gagal memulihkan dompet. Silakan coba beberapa saat lagi.",
    };
  }
}

export async function deleteWalletAction(
  walletId: string
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  if (!walletId) {
    return { ok: false, error: "Dompet tidak ditemukan." };
  }

  try {
    const wallet = await prisma.wallet.findFirst({
      where: { id: walletId, userId },
      select: {
        id: true,
        _count: {
          select: {
            transactions: true,
            incomingTransfers: true,
            recurringSourceRules: true,
            recurringDestRules: true,
          },
        },
      },
    });

    if (!wallet) {
      return { ok: false, error: "Dompet tidak ditemukan." };
    }

    const totalTransactions =
      wallet._count.transactions + wallet._count.incomingTransfers;
    const totalRecurring =
      wallet._count.recurringSourceRules + wallet._count.recurringDestRules;

    if (totalTransactions > 0 || totalRecurring > 0) {
      return {
        ok: false,
        error:
          "Dompet yang sudah memiliki transaksi atau jadwal berulang tidak dapat dihapus permanen. Gunakan fitur arsip.",
      };
    }

    await prisma.wallet.deleteMany({
      where: { id: walletId, userId },
    });

    revalidatePath("/");
    revalidatePath("/dompet");
    return { ok: true };
  } catch (error) {
    console.error("Gagal menghapus dompet:", error);
    return {
      ok: false,
      error:
        "Dompet tidak dapat dihapus karena masih terhubung dengan data lain. Gunakan fitur arsip.",
    };
  }
}
