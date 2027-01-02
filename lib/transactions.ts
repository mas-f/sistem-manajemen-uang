import {
  CategoryType,
  TransactionType,
  WalletType,
} from "@/app/generated/prisma/enums";
import type { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { serializeMoney } from "@/lib/money";
import { ensureDefaultCategories } from "@/lib/seed-categories";
import { syncDueRecurringRules } from "@/lib/recurring";
import {
  formatJakartaMonthYear,
  getJakartaDateKey,
  getJakartaMonthRange,
  getJakartaYearMonth,
} from "@/lib/date";

export interface SelectWalletOption {
  id: string;
  name: string;
  type: WalletType;
  institution: string | null;
}

export interface SelectCategoryOption {
  id: string;
  name: string;
  type: CategoryType;
  icon: string;
}

export interface TransactionFormOptions {
  wallets: SelectWalletOption[];
  categories: SelectCategoryOption[];
}

export interface TransactionRecord {
  id: string;
  type: TransactionType;
  amount: number;
  adminFee: number;
  walletId: string;
  walletName: string;
  destinationWalletId: string | null;
  destinationWalletName: string | null;
  categoryId: string | null;
  categoryName: string | null;
  note: string | null;
  receiptUrl: string | null;
  occurredAt: string;
  occurredDateKey: string;
}

export interface HistoryFilterParams {
  year?: number;
  month?: number;
  type?: "ALL" | TransactionType;
  walletId?: string;
  categoryId?: string;
  search?: string;
  limit?: number;
}

export interface HistoryPageData {
  year: number;
  month: number;
  periodLabel: string;
  items: TransactionRecord[];
  totalCount: number;
  hasMore: boolean;
  limit: number;
  summary: {
    income: number;
    expense: number;
    net: number;
  };
  formOptions: TransactionFormOptions;
}

export async function getTransactionFormOptions(
  userId: string
): Promise<TransactionFormOptions> {
  await ensureDefaultCategories(userId);

  const [wallets, categories] = await Promise.all([
    prisma.wallet.findMany({
      where: { userId, isArchived: false },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        name: true,
        type: true,
        institution: true,
      },
    }),
    prisma.category.findMany({
      where: { userId, isArchived: false },
      orderBy: [{ type: "asc" }, { isDefault: "desc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        type: true,
        icon: true,
      },
    }),
  ]);

  return { wallets, categories };
}

export async function getHistoryPageData(
  userId: string,
  params: HistoryFilterParams = {}
): Promise<HistoryPageData> {
  await syncDueRecurringRules(userId);

  const nowJakarta = getJakartaYearMonth();
  const year =
    params.year && params.year >= 2000 && params.year <= 2100
      ? params.year
      : nowJakarta.year;
  const month =
    params.month && params.month >= 1 && params.month <= 12
      ? params.month
      : nowJakarta.month;
  const limit =
    params.limit && params.limit >= 10 && params.limit <= 200
      ? params.limit
      : 30;

  const { start, end } = getJakartaMonthRange(year, month);
  const periodLabel = formatJakartaMonthYear(year, month);

  const where: Prisma.TransactionWhereInput = {
    userId,
    occurredAt: { gte: start, lt: end },
  };

  if (params.type && params.type !== "ALL") {
    where.type = params.type;
  }

  if (params.walletId) {
    where.OR = [
      { walletId: params.walletId },
      { destinationWalletId: params.walletId },
    ];
  }

  if (params.categoryId) {
    where.categoryId = params.categoryId;
  }

  if (params.search && params.search.trim().length > 0) {
    where.note = {
      contains: params.search.trim(),
      mode: "insensitive",
    };
  }

  const [formOptions, rawItems, totalCount, incomeExpenseAgg, transferFeeAgg] =
    await Promise.all([
      getTransactionFormOptions(userId),
      prisma.transaction.findMany({
        where,
        orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
        take: limit,
        select: {
          id: true,
          type: true,
          amount: true,
          adminFee: true,
          walletId: true,
          destinationWalletId: true,
          categoryId: true,
          note: true,
          receiptUrl: true,
          occurredAt: true,
          wallet: { select: { name: true } },
          destinationWallet: { select: { name: true } },
          category: { select: { name: true } },
        },
      }),
      prisma.transaction.count({ where }),
      prisma.transaction.groupBy({
        by: ["type"],
        where: {
          ...where,
          excludeFromStats: false,
          type:
            params.type && params.type !== "ALL"
              ? params.type === TransactionType.TRANSFER
                ? { in: [] }
                : params.type
              : { in: [TransactionType.INCOME, TransactionType.EXPENSE] },
        },
        _sum: { amount: true },
      }),
      prisma.transaction.aggregate({
        where: {
          ...where,
          excludeFromStats: false,
          type: TransactionType.TRANSFER,
          adminFee: { gt: BigInt(0) },
        },
        _sum: { adminFee: true },
      }),
    ]);

  let incomeBigInt = BigInt(0);
  let expenseBigInt = BigInt(0);

  for (const row of incomeExpenseAgg) {
    const sum = row._sum.amount ?? BigInt(0);
    if (row.type === TransactionType.INCOME) {
      incomeBigInt += sum;
    } else if (row.type === TransactionType.EXPENSE) {
      expenseBigInt += sum;
    }
  }

  if (!params.type || params.type === "ALL" || params.type === "TRANSFER") {
    expenseBigInt += transferFeeAgg._sum.adminFee ?? BigInt(0);
  }

  const items: TransactionRecord[] = rawItems.map((tx) => ({
    id: tx.id,
    type: tx.type,
    amount: serializeMoney(tx.amount),
    adminFee: serializeMoney(tx.adminFee),
    walletId: tx.walletId,
    walletName: tx.wallet.name,
    destinationWalletId: tx.destinationWalletId,
    destinationWalletName: tx.destinationWallet?.name ?? null,
    categoryId: tx.categoryId,
    categoryName: tx.category?.name ?? null,
    note: tx.note,
    receiptUrl: tx.receiptUrl,
    occurredAt: tx.occurredAt.toISOString(),
    occurredDateKey: getJakartaDateKey(tx.occurredAt),
  }));

  return {
    year,
    month,
    periodLabel,
    items,
    totalCount,
    hasMore: totalCount > items.length,
    limit,
    summary: {
      income: serializeMoney(incomeBigInt),
      expense: serializeMoney(expenseBigInt),
      net: serializeMoney(incomeBigInt - expenseBigInt),
    },
    formOptions,
  };
}
