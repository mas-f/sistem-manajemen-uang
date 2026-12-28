import { CategoryType } from "@/app/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

const DEFAULT_CATEGORIES: Array<{
  name: string;
  type: CategoryType;
  icon: string;
}> = [
  // Pemasukan
  { name: "Gaji", type: CategoryType.INCOME, icon: "briefcase" },
  { name: "Bonus", type: CategoryType.INCOME, icon: "gift" },
  { name: "Freelance", type: CategoryType.INCOME, icon: "laptop" },
  { name: "Investasi", type: CategoryType.INCOME, icon: "trending-up" },
  { name: "Lainnya", type: CategoryType.INCOME, icon: "plus-circle" },

  // Pengeluaran
  { name: "Makan & Minum", type: CategoryType.EXPENSE, icon: "utensils" },
  { name: "Transportasi", type: CategoryType.EXPENSE, icon: "car" },
  { name: "Belanja", type: CategoryType.EXPENSE, icon: "shopping-bag" },
  { name: "Tagihan & Utilitas", type: CategoryType.EXPENSE, icon: "receipt" },
  { name: "Kesehatan", type: CategoryType.EXPENSE, icon: "heart-pulse" },
  { name: "Hiburan", type: CategoryType.EXPENSE, icon: "film" },
  { name: "Pendidikan", type: CategoryType.EXPENSE, icon: "graduation-cap" },
  { name: "Biaya Admin", type: CategoryType.EXPENSE, icon: "landmark" },
  { name: "Lainnya", type: CategoryType.EXPENSE, icon: "tag" },
];

/**
 * Seed kategori default secara idempoten saat user pertama kali masuk.
 * Tidak akan menimpa atau menduplikasi kategori jika user sudah punya kategori.
 */
export async function ensureDefaultCategories(userId: string): Promise<void> {
  const existingCount = await prisma.category.count({
    where: { userId },
  });

  if (existingCount > 0) return;

  await prisma.category.createMany({
    data: DEFAULT_CATEGORIES.map((category) => ({
      userId,
      name: category.name,
      type: category.type,
      icon: category.icon,
      isDefault: true,
    })),
    skipDuplicates: true,
  });
}
