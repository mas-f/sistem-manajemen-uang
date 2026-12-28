"use server";

import { revalidatePath } from "next/cache";
import {
  DebtStatus,
  DebtType,
  TransactionType,
} from "@/app/generated/prisma/enums";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getJakartaDateKey } from "@/lib/date";
import {
  createDebtPaymentSchema,
  createDebtSchema,
  updateDebtSchema,
  type CreateDebtInput,
  type CreateDebtPaymentInput,
  type UpdateDebtInput,
} from "@/lib/validations/debt";

export interface ActionResult {
  ok: boolean;
  error?: string;
}

async function requireUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

function parseJakartaDateInput(dateStr: string): Date {
  const now = new Date();
  if (dateStr === getJakartaDateKey(now)) {
    return now;
  }
  return new Date(`${dateStr}T12:00:00+07:00`);
}

function revalidateDebtPaths() {
  revalidatePath("/");
  revalidatePath("/utang-piutang");
  revalidatePath("/dompet");
  revalidatePath("/riwayat");
}

export async function createDebtAction(
  input: CreateDebtInput
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  const parsed = createDebtSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: firstIssue?.message ?? "Data utang/piutang tidak valid.",
    };
  }

  const data = parsed.data;

  try {
    if (data.recordWalletMutation && data.initialWalletId) {
      const wallet = await prisma.wallet.findFirst({
        where: { id: data.initialWalletId, userId },
        select: { id: true },
      });
      if (!wallet) {
        return { ok: false, error: "Dompet yang dipilih tidak ditemukan." };
      }
    }

    await prisma.$transaction(async (tx) => {
      const createdDebt = await tx.debt.create({
        data: {
          userId,
          type: data.type,
          counterpartyName: data.counterpartyName,
          principalAmount: BigInt(data.principalAmount),
          dueDate: data.dueDate ? new Date(`${data.dueDate}T12:00:00+07:00`) : null,
          note: data.note,
          status: DebtStatus.ACTIVE,
          initialWalletId: data.recordWalletMutation
            ? data.initialWalletId
            : null,
        },
        select: { id: true },
      });

      if (data.recordWalletMutation && data.initialWalletId) {
        // Utang (PAYABLE) = uang masuk ke dompet saya; Piutang (RECEIVABLE) = uang keluar dari dompet saya
        const txType =
          data.type === DebtType.PAYABLE
            ? TransactionType.INCOME
            : TransactionType.EXPENSE;
        const txNote =
          data.type === DebtType.PAYABLE
            ? `Mutasi utang dari ${data.counterpartyName}`
            : `Mutasi piutang ke ${data.counterpartyName}`;

        await tx.transaction.create({
          data: {
            userId,
            type: txType,
            amount: BigInt(data.principalAmount),
            adminFee: BigInt(0),
            walletId: data.initialWalletId,
            debtId: createdDebt.id,
            note: data.note ? `${txNote} — ${data.note}` : txNote,
            occurredAt: new Date(),
            excludeFromStats: true,
          },
        });
      }
    });

    revalidateDebtPaths();
    return { ok: true };
  } catch (error) {
    console.error("Gagal mencatat utang/piutang:", error);
    return {
      ok: false,
      error: "Gagal menyimpan catatan utang/piutang. Silakan coba lagi.",
    };
  }
}

export async function updateDebtAction(
  debtId: string,
  input: UpdateDebtInput
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  if (!debtId) {
    return { ok: false, error: "Catatan tidak ditemukan." };
  }

  const parsed = updateDebtSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: firstIssue?.message ?? "Data tidak valid.",
    };
  }

  const data = parsed.data;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.debt.findFirst({
        where: { id: debtId, userId },
        select: {
          id: true,
          initialTransaction: { select: { id: true } },
        },
      });

      if (!existing) {
        return { ok: false, error: "Catatan tidak ditemukan." };
      }

      const paidAgg = await tx.debtPayment.aggregate({
        where: { debtId, userId },
        _sum: { amount: true },
      });
      const totalPaid = paidAgg._sum.amount ?? BigInt(0);
      const nextPrincipal = BigInt(data.principalAmount);

      if (nextPrincipal < totalPaid) {
        return {
          ok: false,
          error:
            "Nominal pokok tidak boleh lebih kecil dari total cicilan yang sudah dibayarkan.",
        };
      }

      const nextStatus =
        totalPaid >= nextPrincipal ? DebtStatus.SETTLED : DebtStatus.ACTIVE;

      await tx.debt.updateMany({
        where: { id: debtId, userId },
        data: {
          counterpartyName: data.counterpartyName,
          principalAmount: nextPrincipal,
          dueDate: data.dueDate
            ? new Date(`${data.dueDate}T12:00:00+07:00`)
            : null,
          note: data.note,
          status: nextStatus,
        },
      });

      if (existing.initialTransaction) {
        await tx.transaction.updateMany({
          where: { id: existing.initialTransaction.id, userId },
          data: { amount: nextPrincipal },
        });
      }

      return { ok: true };
    });

    if (!result.ok) return result;

    revalidateDebtPaths();
    return { ok: true };
  } catch (error) {
    console.error("Gagal memperbarui utang/piutang:", error);
    return {
      ok: false,
      error: "Gagal memperbarui catatan. Silakan coba beberapa saat lagi.",
    };
  }
}

export async function deleteDebtAction(debtId: string): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  if (!debtId) {
    return { ok: false, error: "Catatan tidak ditemukan." };
  }

  try {
    const deleted = await prisma.$transaction(async (tx) => {
      const existing = await tx.debt.findFirst({
        where: { id: debtId, userId },
        select: {
          id: true,
          payments: { select: { id: true } },
        },
      });

      if (!existing) return false;

      const paymentIds = existing.payments.map((p) => p.id);

      // Hapus seluruh mutasi transaksi dompet yang terhubung secara atomik
      await tx.transaction.deleteMany({
        where: {
          userId,
          OR: [
            { debtId: existing.id },
            ...(paymentIds.length > 0
              ? [{ debtPaymentId: { in: paymentIds } }]
              : []),
          ],
        },
      });

      await tx.debt.deleteMany({
        where: { id: existing.id, userId },
      });

      return true;
    });

    if (!deleted) {
      return { ok: false, error: "Catatan tidak ditemukan." };
    }

    revalidateDebtPaths();
    return { ok: true };
  } catch (error) {
    console.error("Gagal menghapus utang/piutang:", error);
    return {
      ok: false,
      error: "Gagal menghapus catatan. Silakan coba beberapa saat lagi.",
    };
  }
}

export async function addDebtPaymentAction(
  input: CreateDebtPaymentInput
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  const parsed = createDebtPaymentSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: firstIssue?.message ?? "Data pembayaran tidak valid.",
    };
  }

  const data = parsed.data;

  try {
    if (data.recordWalletMutation && data.walletId) {
      const wallet = await prisma.wallet.findFirst({
        where: { id: data.walletId, userId },
        select: { id: true },
      });
      if (!wallet) {
        return { ok: false, error: "Dompet yang dipilih tidak ditemukan." };
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const debt = await tx.debt.findFirst({
        where: { id: data.debtId, userId },
        select: {
          id: true,
          type: true,
          counterpartyName: true,
          principalAmount: true,
          status: true,
        },
      });

      if (!debt) {
        return { ok: false, error: "Catatan utang/piutang tidak ditemukan." };
      }

      const paidAgg = await tx.debtPayment.aggregate({
        where: { debtId: debt.id, userId },
        _sum: { amount: true },
      });

      const alreadyPaid = paidAgg._sum.amount ?? BigInt(0);
      const remaining = debt.principalAmount - alreadyPaid;
      const paymentAmount = BigInt(data.amount);

      if (remaining <= BigInt(0)) {
        return {
          ok: false,
          error: "Catatan ini sudah lunas sepenuhnya.",
        };
      }

      if (paymentAmount > remaining) {
        return {
          ok: false,
          error: "Nominal cicilan melebihi sisa utang/piutang.",
        };
      }

      const paidAtDate = parseJakartaDateInput(data.paidAt);

      const createdPayment = await tx.debtPayment.create({
        data: {
          userId,
          debtId: debt.id,
          amount: paymentAmount,
          walletId: data.recordWalletMutation ? data.walletId : null,
          paidAt: paidAtDate,
          note: data.note,
        },
        select: { id: true },
      });

      if (data.recordWalletMutation && data.walletId) {
        // Bayar utang (PAYABLE) = uang keluar; Terima cicilan piutang (RECEIVABLE) = uang masuk
        const txType =
          debt.type === DebtType.PAYABLE
            ? TransactionType.EXPENSE
            : TransactionType.INCOME;
        const baseNote =
          debt.type === DebtType.PAYABLE
            ? `Cicilan utang ke ${debt.counterpartyName}`
            : `Cicilan piutang dari ${debt.counterpartyName}`;

        await tx.transaction.create({
          data: {
            userId,
            type: txType,
            amount: paymentAmount,
            adminFee: BigInt(0),
            walletId: data.walletId,
            debtPaymentId: createdPayment.id,
            note: data.note ? `${baseNote} — ${data.note}` : baseNote,
            occurredAt: paidAtDate,
            excludeFromStats: true,
          },
        });
      }

      const newTotalPaid = alreadyPaid + paymentAmount;
      if (newTotalPaid >= debt.principalAmount) {
        await tx.debt.updateMany({
          where: { id: debt.id, userId },
          data: { status: DebtStatus.SETTLED },
        });
      }

      return { ok: true };
    });

    if (!result.ok) return result;

    revalidateDebtPaths();
    return { ok: true };
  } catch (error) {
    console.error("Gagal mencatat cicilan:", error);
    return {
      ok: false,
      error: "Gagal menyimpan cicilan. Silakan coba beberapa saat lagi.",
    };
  }
}

export async function deleteDebtPaymentAction(
  paymentId: string
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) {
    return { ok: false, error: "Sesi berakhir. Silakan masuk kembali." };
  }

  if (!paymentId) {
    return { ok: false, error: "Data cicilan tidak ditemukan." };
  }

  try {
    const deleted = await prisma.$transaction(async (tx) => {
      const payment = await tx.debtPayment.findFirst({
        where: { id: paymentId, userId },
        select: { id: true, debtId: true },
      });

      if (!payment) return false;

      // Hapus mutasi dompet terkait cicilan ini (bila ada)
      await tx.transaction.deleteMany({
        where: { debtPaymentId: payment.id, userId },
      });

      await tx.debtPayment.deleteMany({
        where: { id: payment.id, userId },
      });

      const debt = await tx.debt.findFirst({
        where: { id: payment.debtId, userId },
        select: { id: true, principalAmount: true },
      });

      if (debt) {
        const paidAgg = await tx.debtPayment.aggregate({
          where: { debtId: debt.id, userId },
          _sum: { amount: true },
        });
        const totalPaid = paidAgg._sum.amount ?? BigInt(0);
        const nextStatus =
          totalPaid >= debt.principalAmount
            ? DebtStatus.SETTLED
            : DebtStatus.ACTIVE;

        await tx.debt.updateMany({
          where: { id: debt.id, userId },
          data: { status: nextStatus },
        });
      }

      return true;
    });

    if (!deleted) {
      return { ok: false, error: "Data cicilan tidak ditemukan." };
    }

    revalidateDebtPaths();
    return { ok: true };
  } catch (error) {
    console.error("Gagal menghapus cicilan:", error);
    return {
      ok: false,
      error: "Gagal menghapus cicilan. Silakan coba beberapa saat lagi.",
    };
  }
}
