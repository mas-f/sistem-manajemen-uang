import { TransactionType, WalletType } from "@/app/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { serializeMoney } from "@/lib/money";
import { getWalletsWithBalances } from "@/lib/wallets";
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
    walletsOverview,
    monthlyStatsAgg,
    monthlyTransferFeeAgg,
    recentRaw,
  ] = await Promise.all([
    getWalletsWithBalances(userId),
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
    totalBalance: walletsOverview.totalBalance,
    monthlyIncome: serializeMoney(monthlyIncomeBigInt),
    monthlyExpense: serializeMoney(monthlyExpenseBigInt),
    monthlyNet: serializeMoney(monthlyIncomeBigInt - monthlyExpenseBigInt),
    wallets: walletsOverview.wallets.map((wallet) => ({
      id: wallet.id,
      name: wallet.name,
      type: wallet.type,
      institution: wallet.institution,
      balance: wallet.balance,
    })),
    recentTransactions,
  };
}
