import { TransactionType } from "@/app/generated/prisma/enums";
import type { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { serializeMoney } from "@/lib/money";
import { getWalletsWithBalances } from "@/lib/wallets";
import {
  formatJakartaDate,
  formatJakartaMonthYear,
  getJakartaDateKey,
  getJakartaMonthRange,
  getJakartaYearMonth,
  JAKARTA_TIMEZONE,
} from "@/lib/date";

export type ReportPreset = "1m" | "3m" | "6m" | "12m" | "custom";

export interface ReportFilterInput {
  preset?: string;
  from?: string;
  to?: string;
  walletId?: string;
}

export interface MonthlyCashflowPoint {
  monthKey: string;
  label: string;
  fullLabel: string;
  income: number;
  expense: number;
  net: number;
}

export interface CategoryBreakdownItem {
  id: string;
  name: string;
  icon: string;
  amount: number;
  percentage: number;
  count: number;
}

export interface ReportTransactionRow {
  id: string;
  occurredAt: string;
  dateKey: string;
  type: TransactionType;
  categoryName: string;
  walletName: string;
  destinationWalletName: string | null;
  amount: number;
  adminFee: number;
  note: string | null;
  excludeFromStats: boolean;
}

export interface ReportData {
  preset: ReportPreset;
  fromKey: string;
  toKey: string;
  periodLabel: string;
  walletId: string;
  walletLabel: string;
  summary: {
    income: number;
    expense: number;
    net: number;
    transactionCount: number;
    currentTotalBalance: number;
  };
  monthlySeries: MonthlyCashflowPoint[];
  expenseByCategory: CategoryBreakdownItem[];
  incomeByCategory: CategoryBreakdownItem[];
  transactions: ReportTransactionRow[];
}

function isValidDateKey(value?: string): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));
}

function formatShortMonth(year: number, month: number): string {
  const sample = new Date(Date.UTC(year, month - 1, 15, 12, 0, 0));
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: JAKARTA_TIMEZONE,
    month: "short",
    year: "2-digit",
  }).format(sample);
}

function resolveDateRange(input: ReportFilterInput): {
  preset: ReportPreset;
  start: Date;
  end: Date;
  fromKey: string;
  toKey: string;
  periodLabel: string;
  monthKeys: Array<{ year: number; month: number; key: string }>;
} {
  const now = getJakartaYearMonth();
  const rawPreset = input.preset;
  const preset: ReportPreset =
    rawPreset === "1m" ||
    rawPreset === "3m" ||
    rawPreset === "6m" ||
    rawPreset === "12m" ||
    rawPreset === "custom"
      ? rawPreset
      : "6m";

  if (
    preset === "custom" &&
    isValidDateKey(input.from) &&
    isValidDateKey(input.to) &&
    input.from <= input.to
  ) {
    const start = new Date(`${input.from}T00:00:00+07:00`);
    const end = new Date(`${input.to}T23:59:59.999+07:00`);
    const monthKeys = buildMonthKeysBetween(input.from, input.to);
    return {
      preset: "custom",
      start,
      end,
      fromKey: input.from,
      toKey: input.to,
      periodLabel: `${formatJakartaDate(start)} – ${formatJakartaDate(end)}`,
      monthKeys,
    };
  }

  const monthsCount =
    preset === "1m" ? 1 : preset === "3m" ? 3 : preset === "12m" ? 12 : 6;
  const effectivePreset: ReportPreset =
    preset === "custom" ? "6m" : preset;

  // Hitung bulan mulai (inklusif) dan bulan akhir (bulan ini)
  const totalEndMonths = now.year * 12 + (now.month - 1);
  const totalStartMonths = totalEndMonths - (monthsCount - 1);
  const startYear = Math.floor(totalStartMonths / 12);
  const startMonth = (totalStartMonths % 12) + 1;

  const { start } = getJakartaMonthRange(startYear, startMonth);
  const { end } = getJakartaMonthRange(now.year, now.month);
  const endInclusive = new Date(end.getTime() - 1);

  const fromKey = getJakartaDateKey(start);
  const toKey = getJakartaDateKey(endInclusive);
  const monthKeys = buildMonthKeysBetween(fromKey, toKey);

  const periodLabel =
    monthsCount === 1
      ? formatJakartaMonthYear(now.year, now.month)
      : `${formatJakartaMonthYear(startYear, startMonth)} – ${formatJakartaMonthYear(now.year, now.month)}`;

  return {
    preset: effectivePreset,
    start,
    end: endInclusive,
    fromKey,
    toKey,
    periodLabel,
    monthKeys,
  };
}

function buildMonthKeysBetween(
  fromKey: string,
  toKey: string
): Array<{ year: number; month: number; key: string }> {
  const [sy, sm] = fromKey.split("-").map(Number);
  const [ey, em] = toKey.split("-").map(Number);

  const result: Array<{ year: number; month: number; key: string }> = [];
  let cursor = sy * 12 + (sm - 1);
  const endCursor = ey * 12 + (em - 1);
  let guard = 0;

  while (cursor <= endCursor && guard < 36) {
    const year = Math.floor(cursor / 12);
    const month = (cursor % 12) + 1;
    const key = `${year}-${String(month).padStart(2, "0")}`;
    result.push({ year, month, key });
    cursor += 1;
    guard += 1;
  }

  return result;
}

export async function getReportData(
  userId: string,
  input: ReportFilterInput = {}
): Promise<ReportData> {
  const range = resolveDateRange(input);
  const walletId = input.walletId?.trim() || "";

  const where: Prisma.TransactionWhereInput = {
    userId,
    occurredAt: { gte: range.start, lte: range.end },
  };

  if (walletId) {
    where.OR = [{ walletId }, { destinationWalletId: walletId }];
  }

  const [walletsOverview, rawTransactions] = await Promise.all([
    getWalletsWithBalances(userId, { includeArchived: true }),
    prisma.transaction.findMany({
      where,
      orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        type: true,
        amount: true,
        adminFee: true,
        note: true,
        occurredAt: true,
        excludeFromStats: true,
        categoryId: true,
        wallet: { select: { id: true, name: true } },
        destinationWallet: { select: { id: true, name: true } },
        category: { select: { id: true, name: true, icon: true } },
      },
    }),
  ]);

  const allWallets = [
    ...walletsOverview.wallets,
    ...walletsOverview.archivedWallets,
  ];
  const selectedWallet = walletId
    ? allWallets.find((w) => w.id === walletId)
    : null;

  const monthlyMap = new Map<
    string,
    { income: bigint; expense: bigint; label: string; fullLabel: string }
  >();

  for (const m of range.monthKeys) {
    monthlyMap.set(m.key, {
      income: BigInt(0),
      expense: BigInt(0),
      label: formatShortMonth(m.year, m.month),
      fullLabel: formatJakartaMonthYear(m.year, m.month),
    });
  }

  const expenseCatMap = new Map<
    string,
    { id: string; name: string; icon: string; amount: bigint; count: number }
  >();
  const incomeCatMap = new Map<
    string,
    { id: string; name: string; icon: string; amount: bigint; count: number }
  >();

  let totalIncomeBigInt = BigInt(0);
  let totalExpenseBigInt = BigInt(0);

  const transactions: ReportTransactionRow[] = rawTransactions.map((tx) => {
    const dateKey = getJakartaDateKey(tx.occurredAt);
    const monthKey = dateKey.slice(0, 7);

    if (!tx.excludeFromStats) {
      const monthBucket = monthlyMap.get(monthKey);

      if (tx.type === TransactionType.INCOME) {
        totalIncomeBigInt += tx.amount;
        if (monthBucket) monthBucket.income += tx.amount;

        const catId = tx.category?.id ?? "uncategorized-income";
        const existing = incomeCatMap.get(catId) ?? {
          id: catId,
          name: tx.category?.name ?? "Lainnya",
          icon: tx.category?.icon ?? "plus-circle",
          amount: BigInt(0),
          count: 0,
        };
        existing.amount += tx.amount;
        existing.count += 1;
        incomeCatMap.set(catId, existing);
      } else if (tx.type === TransactionType.EXPENSE) {
        totalExpenseBigInt += tx.amount;
        if (monthBucket) monthBucket.expense += tx.amount;

        const catId = tx.category?.id ?? "uncategorized-expense";
        const existing = expenseCatMap.get(catId) ?? {
          id: catId,
          name: tx.category?.name ?? "Lainnya",
          icon: tx.category?.icon ?? "tag",
          amount: BigInt(0),
          count: 0,
        };
        existing.amount += tx.amount;
        existing.count += 1;
        expenseCatMap.set(catId, existing);
      } else if (
        tx.type === TransactionType.TRANSFER &&
        tx.adminFee > BigInt(0) &&
        (!walletId || tx.wallet.id === walletId)
      ) {
        totalExpenseBigInt += tx.adminFee;
        if (monthBucket) monthBucket.expense += tx.adminFee;

        const catId = "transfer-admin-fee";
        const existing = expenseCatMap.get(catId) ?? {
          id: catId,
          name: "Biaya Admin Transfer",
          icon: "landmark",
          amount: BigInt(0),
          count: 0,
        };
        existing.amount += tx.adminFee;
        existing.count += 1;
        expenseCatMap.set(catId, existing);
      }
    }

    return {
      id: tx.id,
      occurredAt: tx.occurredAt.toISOString(),
      dateKey,
      type: tx.type,
      categoryName:
        tx.type === TransactionType.TRANSFER
          ? "Transfer"
          : (tx.category?.name ?? "Tanpa kategori"),
      walletName: tx.wallet.name,
      destinationWalletName: tx.destinationWallet?.name ?? null,
      amount: serializeMoney(tx.amount),
      adminFee: serializeMoney(tx.adminFee),
      note: tx.note,
      excludeFromStats: tx.excludeFromStats,
    };
  });

  const totalIncome = serializeMoney(totalIncomeBigInt);
  const totalExpense = serializeMoney(totalExpenseBigInt);

  const monthlySeries: MonthlyCashflowPoint[] = Array.from(
    monthlyMap.entries()
  ).map(([monthKey, val]) => {
    const inc = serializeMoney(val.income);
    const exp = serializeMoney(val.expense);
    return {
      monthKey,
      label: val.label,
      fullLabel: val.fullLabel,
      income: inc,
      expense: exp,
      net: inc - exp,
    };
  });

  const expenseByCategory: CategoryBreakdownItem[] = Array.from(
    expenseCatMap.values()
  )
    .map((item) => {
      const amount = serializeMoney(item.amount);
      return {
        id: item.id,
        name: item.name,
        icon: item.icon,
        amount,
        percentage:
          totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0,
        count: item.count,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const incomeByCategory: CategoryBreakdownItem[] = Array.from(
    incomeCatMap.values()
  )
    .map((item) => {
      const amount = serializeMoney(item.amount);
      return {
        id: item.id,
        name: item.name,
        icon: item.icon,
        amount,
        percentage:
          totalIncome > 0 ? Math.round((amount / totalIncome) * 100) : 0,
        count: item.count,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  return {
    preset: range.preset,
    fromKey: range.fromKey,
    toKey: range.toKey,
    periodLabel: range.periodLabel,
    walletId,
    walletLabel: selectedWallet ? selectedWallet.name : "Semua dompet",
    summary: {
      income: totalIncome,
      expense: totalExpense,
      net: totalIncome - totalExpense,
      transactionCount: transactions.length,
      currentTotalBalance: selectedWallet
        ? selectedWallet.balance
        : walletsOverview.totalBalance,
    },
    monthlySeries,
    expenseByCategory,
    incomeByCategory,
    transactions,
  };
}
