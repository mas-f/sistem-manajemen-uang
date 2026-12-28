import { DebtStatus, DebtType } from "@/app/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { serializeMoney } from "@/lib/money";
import { getJakartaDateKey } from "@/lib/date";

export interface DebtPaymentItem {
  id: string;
  amount: number;
  paidAt: string;
  paidDateKey: string;
  note: string | null;
  walletId: string | null;
  walletName: string | null;
  hasWalletMutation: boolean;
}

export interface DebtItem {
  id: string;
  type: DebtType;
  counterpartyName: string;
  principalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  percentage: number;
  status: DebtStatus;
  dueDate: string | null;
  dueDateKey: string | null;
  isOverdue: boolean;
  isDueSoon: boolean;
  note: string | null;
  initialWalletName: string | null;
  hasInitialMutation: boolean;
  payments: DebtPaymentItem[];
  createdAt: string;
}

export interface DebtsOverview {
  items: DebtItem[];
  totalPayableRemaining: number;
  totalReceivableRemaining: number;
  activePayableCount: number;
  activeReceivableCount: number;
  overdueCount: number;
}

export async function getDebtsOverview(userId: string): Promise<DebtsOverview> {
  const debts = await prisma.debt.findMany({
    where: { userId },
    orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      type: true,
      counterpartyName: true,
      principalAmount: true,
      dueDate: true,
      note: true,
      status: true,
      createdAt: true,
      initialWallet: { select: { name: true } },
      initialTransaction: { select: { id: true } },
      payments: {
        orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
        select: {
          id: true,
          amount: true,
          paidAt: true,
          note: true,
          walletId: true,
          wallet: { select: { name: true } },
          transaction: { select: { id: true } },
        },
      },
    },
  });

  const now = new Date();
  const todayKey = getJakartaDateKey(now);
  const sevenDaysLaterKey = getJakartaDateKey(
    new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
  );

  let totalPayableBigInt = BigInt(0);
  let totalReceivableBigInt = BigInt(0);
  let activePayableCount = 0;
  let activeReceivableCount = 0;
  let overdueCount = 0;

  const items: DebtItem[] = debts.map((debt) => {
    let paidBigInt = BigInt(0);
    const payments: DebtPaymentItem[] = debt.payments.map((payment) => {
      paidBigInt += payment.amount;
      return {
        id: payment.id,
        amount: serializeMoney(payment.amount),
        paidAt: payment.paidAt.toISOString(),
        paidDateKey: getJakartaDateKey(payment.paidAt),
        note: payment.note,
        walletId: payment.walletId,
        walletName: payment.wallet?.name ?? null,
        hasWalletMutation: Boolean(payment.transaction),
      };
    });

    const remainingBigInt =
      debt.principalAmount > paidBigInt
        ? debt.principalAmount - paidBigInt
        : BigInt(0);

    const principalAmount = serializeMoney(debt.principalAmount);
    const paidAmount = serializeMoney(paidBigInt);
    const remainingAmount = serializeMoney(remainingBigInt);
    const percentage =
      principalAmount > 0
        ? Math.min(100, Math.round((paidAmount / principalAmount) * 100))
        : 0;

    const dueDateKey = debt.dueDate ? getJakartaDateKey(debt.dueDate) : null;
    const isActive = debt.status === DebtStatus.ACTIVE;
    const isOverdue = Boolean(isActive && dueDateKey && dueDateKey < todayKey);
    const isDueSoon = Boolean(
      isActive &&
        dueDateKey &&
        dueDateKey >= todayKey &&
        dueDateKey <= sevenDaysLaterKey
    );

    if (isActive) {
      if (debt.type === DebtType.PAYABLE) {
        totalPayableBigInt += remainingBigInt;
        activePayableCount += 1;
      } else {
        totalReceivableBigInt += remainingBigInt;
        activeReceivableCount += 1;
      }
      if (isOverdue) {
        overdueCount += 1;
      }
    }

    return {
      id: debt.id,
      type: debt.type,
      counterpartyName: debt.counterpartyName,
      principalAmount,
      paidAmount,
      remainingAmount,
      percentage,
      status: debt.status,
      dueDate: debt.dueDate ? debt.dueDate.toISOString() : null,
      dueDateKey,
      isOverdue,
      isDueSoon,
      note: debt.note,
      initialWalletName: debt.initialWallet?.name ?? null,
      hasInitialMutation: Boolean(debt.initialTransaction),
      payments,
      createdAt: debt.createdAt.toISOString(),
    };
  });

  return {
    items,
    totalPayableRemaining: serializeMoney(totalPayableBigInt),
    totalReceivableRemaining: serializeMoney(totalReceivableBigInt),
    activePayableCount,
    activeReceivableCount,
    overdueCount,
  };
}
