import { TransactionType, WalletType } from "@/app/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { serializeMoney } from "@/lib/money";
import {
  formatJakartaMonthYear,
  getJakartaMonthRange,
  getJakartaYearMonth,
} from "@/lib/date";

export interface WalletSummary {
  id: string;
  name: string;
  type: WalletType;
  institution: string | null;
  balance: number;
}

export interface RecentTransactionItem {
  id: string;
  type: TransactionType;
  amount: number;
  adminFee: number;
  note: string | null;
  occurredAt: string;
  walletName: string;
  destinationWalletName: string | null;
  categoryName: string | null;
}

export interface DashboardData {
  periodLabel: string;
  totalBalance: number;
  monthlyIncome: number;
  monthlyExpense: number;
  monthlyNet: number;
  wallets: WalletSummary[];
  recentTransactions: RecentTransactionItem[];
}

export async function getDashboardData(userId: string): Promise<DashboardData> {
  const { year, month } = getJakartaYearMonth();
  const { start, end } = getJakartaMonthRange(year, month);
  const periodLabel = formatJakartaMonthYear(year, month);

  const [
    wallets,
    primaryAgg,
    incomingTransferAgg,
    monthlyStatsAgg,
    monthlyTransferFeeAgg,
    recentRaw,
  ] = await Promise.all([
    prisma.wallet.findMany({
      where: { userId, isArchived: false },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        name: true,
        type: true,
        institution: true,
        initialBalance: true,
      },
    }),
    prisma.transaction.groupBy({
      by: ["walletId", "type"],
      where: { userId },
      _sum: { amount: true, adminFee: true },
    }),
    prisma.transaction.groupBy({
      by: ["destinationWalletId"],
      where: {
        userId,
        type: TransactionType.TRANSFER,
        destinationWalletId: { not: null },
      },
      _sum: { amount: true },
    }),
    prisma.transaction.groupBy({
      by: ["type"],
      where: {
        userId,
        excludeFromStats: false,
        type: { in: [TransactionType.INCOME, TransactionType.EXPENSE] },
        occurredAt: { gte: start, lt: end },
      },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: {
        userId,
        excludeFromStats: false,
        type: TransactionType.TRANSFER,
        adminFee: { gt: BigInt(0) },
        occurredAt: { gte: start, lt: end },
      },
      _sum: { adminFee: true },
    }),
    prisma.transaction.findMany({
      where: { userId },
      orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
      take: 8,
      select: {
        id: true,
        type: true,
        amount: true,
        adminFee: true,
        note: true,
        occurredAt: true,
        wallet: { select: { name: true } },
        destinationWallet: { select: { name: true } },
        category: { select: { name: true } },
      },
    }),
  ]);

  const deltaByWallet = new Map<string, bigint>();

  for (const row of primaryAgg) {
    const current = deltaByWallet.get(row.walletId) ?? BigInt(0);
    const amount = row._sum.amount ?? BigInt(0);
    const fee = row._sum.adminFee ?? BigInt(0);

    if (row.type === TransactionType.INCOME) {
      deltaByWallet.set(row.walletId, current + amount);
    } else if (row.type === TransactionType.EXPENSE) {
      deltaByWallet.set(row.walletId, current - amount);
    } else if (row.type === TransactionType.TRANSFER) {
      deltaByWallet.set(row.walletId, current - amount - fee);
    }
  }

  for (const row of incomingTransferAgg) {
    if (!row.destinationWalletId) continue;
    const current = deltaByWallet.get(row.destinationWalletId) ?? BigInt(0);
    const amount = row._sum.amount ?? BigInt(0);
    deltaByWallet.set(row.destinationWalletId, current + amount);
  }

  let totalBalanceBigInt = BigInt(0);
  const walletSummaries: WalletSummary[] = wallets.map((wallet) => {
    const balance =
      wallet.initialBalance + (deltaByWallet.get(wallet.id) ?? BigInt(0));
    totalBalanceBigInt += balance;
    return {
      id: wallet.id,
      name: wallet.name,
      type: wallet.type,
      institution: wallet.institution,
      balance: serializeMoney(balance),
    };
  });

  let monthlyIncomeBigInt = BigInt(0);
  let monthlyExpenseBigInt = BigInt(0);

  for (const row of monthlyStatsAgg) {
    const sum = row._sum.amount ?? BigInt(0);
    if (row.type === TransactionType.INCOME) {
      monthlyIncomeBigInt += sum;
    } else if (row.type === TransactionType.EXPENSE) {
      monthlyExpenseBigInt += sum;
    }
  }

  monthlyExpenseBigInt += monthlyTransferFeeAgg._sum.adminFee ?? BigInt(0);

  const recentTransactions: RecentTransactionItem[] = recentRaw.map((tx) => ({
    id: tx.id,
    type: tx.type,
    amount: serializeMoney(tx.amount),
    adminFee: serializeMoney(tx.adminFee),
    note: tx.note,
    occurredAt: tx.occurredAt.toISOString(),
    walletName: tx.wallet.name,
    destinationWalletName: tx.destinationWallet?.name ?? null,
    categoryName: tx.category?.name ?? null,
  }));

  return {
    periodLabel,
    totalBalance: serializeMoney(totalBalanceBigInt),
    monthlyIncome: serializeMoney(monthlyIncomeBigInt),
    monthlyExpense: serializeMoney(monthlyExpenseBigInt),
    monthlyNet: serializeMoney(monthlyIncomeBigInt - monthlyExpenseBigInt),
    wallets: walletSummaries,
    recentTransactions,
  };
}
