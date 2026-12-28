import { CategoryType, TransactionType } from "@/app/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { serializeMoney } from "@/lib/money";
import { ensureDefaultCategories } from "@/lib/seed-categories";
import {
  formatJakartaMonthYear,
  getJakartaMonthRange,
  getJakartaYearMonth,
} from "@/lib/date";

export type BudgetStatus = "safe" | "warning" | "exceeded";

export interface MonthlyBudgetItem {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
  limitAmount: number;
  spentAmount: number;
  remainingAmount: number;
  percentage: number;
  status: BudgetStatus;
}

export interface ExpenseCategoryOption {
  id: string;
  name: string;
  icon: string;
}

export interface MonthlyBudgetsData {
  year: number;
  month: number;
  periodLabel: string;
  previousPeriodLabel: string;
  previousMonthBudgetCount: number;
  items: MonthlyBudgetItem[];
  availableCategories: ExpenseCategoryOption[];
  totalLimit: number;
  totalSpent: number;
  totalRemaining: number;
  overallPercentage: number;
  overallStatus: BudgetStatus;
}

export function getPreviousMonth(year: number, month: number): {
  year: number;
  month: number;
} {
  if (month === 1) {
    return { year: year - 1, month: 12 };
  }
  return { year, month: month - 1 };
}

function resolveBudgetStatus(spent: number, limit: number): {
  percentage: number;
  status: BudgetStatus;
} {
  if (limit <= 0) {
    return { percentage: 0, status: "safe" };
  }
  const exactRatio = (spent / limit) * 100;
  const percentage = Math.round(exactRatio);
  if (spent >= limit) {
    return { percentage: Math.max(percentage, 100), status: "exceeded" };
  }
  if (exactRatio >= 80) {
    return { percentage, status: "warning" };
  }
  return { percentage, status: "safe" };
}

export async function getMonthlyBudgetsData(
  userId: string,
  params: { year?: number; month?: number } = {}
): Promise<MonthlyBudgetsData> {
  await ensureDefaultCategories(userId);

  const nowJakarta = getJakartaYearMonth();
  const year =
    params.year && params.year >= 2000 && params.year <= 2100
      ? params.year
      : nowJakarta.year;
  const month =
    params.month && params.month >= 1 && params.month <= 12
      ? params.month
      : nowJakarta.month;

  const prev = getPreviousMonth(year, month);
  const { start, end } = getJakartaMonthRange(year, month);
  const periodLabel = formatJakartaMonthYear(year, month);
  const previousPeriodLabel = formatJakartaMonthYear(prev.year, prev.month);

  const [budgetsRaw, expenseCategories, spentAgg, previousMonthBudgetCount] =
    await Promise.all([
      prisma.monthlyBudget.findMany({
        where: { userId, year, month },
        select: {
          id: true,
          categoryId: true,
          limitAmount: true,
          category: {
            select: {
              name: true,
              icon: true,
            },
          },
        },
      }),
      prisma.category.findMany({
        where: {
          userId,
          type: CategoryType.EXPENSE,
          isArchived: false,
        },
        orderBy: [{ isDefault: "desc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          icon: true,
        },
      }),
      prisma.transaction.groupBy({
        by: ["categoryId"],
        where: {
          userId,
          type: TransactionType.EXPENSE,
          excludeFromStats: false,
          categoryId: { not: null },
          occurredAt: { gte: start, lt: end },
        },
        _sum: { amount: true },
      }),
      prisma.monthlyBudget.count({
        where: {
          userId,
          year: prev.year,
          month: prev.month,
          category: { isArchived: false },
        },
      }),
    ]);

  const spentByCategory = new Map<string, bigint>();
  for (const row of spentAgg) {
    if (!row.categoryId) continue;
    spentByCategory.set(row.categoryId, row._sum.amount ?? BigInt(0));
  }

  let totalLimitBigInt = BigInt(0);
  let totalSpentBigInt = BigInt(0);
  const budgetedCategoryIds = new Set<string>();

  const items: MonthlyBudgetItem[] = budgetsRaw.map((budget) => {
    budgetedCategoryIds.add(budget.categoryId);
    const spentBigInt = spentByCategory.get(budget.categoryId) ?? BigInt(0);
    totalLimitBigInt += budget.limitAmount;
    totalSpentBigInt += spentBigInt;

    const limitAmount = serializeMoney(budget.limitAmount);
    const spentAmount = serializeMoney(spentBigInt);
    const remainingAmount = limitAmount - spentAmount;
    const { percentage, status } = resolveBudgetStatus(
      spentAmount,
      limitAmount
    );

    return {
      id: budget.id,
      categoryId: budget.categoryId,
      categoryName: budget.category.name,
      categoryIcon: budget.category.icon,
      limitAmount,
      spentAmount,
      remainingAmount,
      percentage,
      status,
    };
  });

  // Urutkan dari persentase terpakai tertinggi agar yang perlu perhatian di atas
  items.sort((a, b) => {
    if (b.percentage !== a.percentage) return b.percentage - a.percentage;
    return a.categoryName.localeCompare(b.categoryName, "id");
  });

  const totalLimit = serializeMoney(totalLimitBigInt);
  const totalSpent = serializeMoney(totalSpentBigInt);
  const totalRemaining = totalLimit - totalSpent;
  const overall = resolveBudgetStatus(totalSpent, totalLimit);

  const availableCategories = expenseCategories.filter(
    (cat) => !budgetedCategoryIds.has(cat.id)
  );

  return {
    year,
    month,
    periodLabel,
    previousPeriodLabel,
    previousMonthBudgetCount,
    items,
    availableCategories,
    totalLimit,
    totalSpent,
    totalRemaining,
    overallPercentage: overall.percentage,
    overallStatus: overall.status,
  };
}

/**
 * Mengambil maksimal 4 anggaran bulan berjalan yang mendekati (>= 80%) atau melewati batas.
 * Ditampilkan ringkas di Beranda hanya jika ada.
 */
export async function getDashboardBudgetAlerts(
  userId: string
): Promise<MonthlyBudgetItem[]> {
  const data = await getMonthlyBudgetsData(userId);
  return data.items
    .filter((item) => item.status === "warning" || item.status === "exceeded")
    .slice(0, 4);
}
