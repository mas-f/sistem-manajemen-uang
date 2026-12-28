import { CategoryType } from "@/app/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { ensureDefaultCategories } from "@/lib/seed-categories";

export interface CategoryItem {
  id: string;
  name: string;
  type: CategoryType;
  icon: string;
  isDefault: boolean;
  isArchived: boolean;
  transactionCount: number;
  budgetCount: number;
  recurringCount: number;
  canDelete: boolean;
  canChangeType: boolean;
}

export interface CategoriesOverview {
  expenseCategories: CategoryItem[];
  incomeCategories: CategoryItem[];
  archivedCategories: CategoryItem[];
  activeCount: number;
}

export async function getCategoriesOverview(
  userId: string
): Promise<CategoriesOverview> {
  await ensureDefaultCategories(userId);

  const rows = await prisma.category.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      type: true,
      icon: true,
      isDefault: true,
      isArchived: true,
      _count: {
        select: {
          transactions: true,
          monthlyBudgets: true,
          recurringRules: true,
        },
      },
    },
  });

  const expenseCategories: CategoryItem[] = [];
  const incomeCategories: CategoryItem[] = [];
  const archivedCategories: CategoryItem[] = [];

  for (const row of rows) {
    const transactionCount = row._count.transactions;
    const budgetCount = row._count.monthlyBudgets;
    const recurringCount = row._count.recurringRules;
    const totalUsage = transactionCount + budgetCount + recurringCount;

    const item: CategoryItem = {
      id: row.id,
      name: row.name,
      type: row.type,
      icon: row.icon,
      isDefault: row.isDefault,
      isArchived: row.isArchived,
      transactionCount,
      budgetCount,
      recurringCount,
      canDelete: totalUsage === 0,
      canChangeType: totalUsage === 0,
    };

    if (row.isArchived) {
      archivedCategories.push(item);
    } else if (row.type === CategoryType.EXPENSE) {
      expenseCategories.push(item);
    } else {
      incomeCategories.push(item);
    }
  }

  return {
    expenseCategories,
    incomeCategories,
    archivedCategories,
    activeCount: expenseCategories.length + incomeCategories.length,
  };
}
