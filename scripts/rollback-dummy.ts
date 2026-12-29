import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../app/generated/prisma/client";

const TARGET_EMAIL = "224260064.mhs@stmikjabar.ac.id";

async function main() {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL atau DIRECT_URL belum diatur di file .env."
    );
  }

  const pool = new Pool({ connectionString });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  try {
    console.log(`Mencari user dengan email: ${TARGET_EMAIL}...`);
    const user = await prisma.user.findUnique({
      where: { email: TARGET_EMAIL },
      select: { id: true, name: true, email: true },
    });

    if (!user) {
      console.log(
        `User dengan email "${TARGET_EMAIL}" tidak ditemukan. Tidak ada data yang dihapus.`
      );
      return;
    }

    const userId = user.id;
    console.log(
      `Menghapus seluruh data keuangan dummy milik ${user.name ?? user.email} (${userId})...`
    );

    const [
      deletedTransactions,
      deletedDebtPayments,
      deletedDebts,
      deletedBudgets,
      deletedRecurring,
      deletedWallets,
      deletedCategories,
    ] = await prisma.$transaction([
      prisma.transaction.deleteMany({ where: { userId } }),
      prisma.debtPayment.deleteMany({ where: { userId } }),
      prisma.debt.deleteMany({ where: { userId } }),
      prisma.monthlyBudget.deleteMany({ where: { userId } }),
      prisma.recurringRule.deleteMany({ where: { userId } }),
      prisma.wallet.deleteMany({ where: { userId } }),
      prisma.category.deleteMany({ where: { userId } }),
    ]);

    console.log("Rollback selesai! Rincian data yang dihapus:");
    console.log(`- Transaction   : ${deletedTransactions.count}`);
    console.log(`- DebtPayment   : ${deletedDebtPayments.count}`);
    console.log(`- Debt          : ${deletedDebts.count}`);
    console.log(`- MonthlyBudget : ${deletedBudgets.count}`);
    console.log(`- RecurringRule : ${deletedRecurring.count}`);
    console.log(`- Wallet        : ${deletedWallets.count}`);
    console.log(`- Category      : ${deletedCategories.count}`);
    console.log(
      "Akun Google & sesi login tetap aman. Saat membuka aplikasi lagi, 14 kategori bawaan akan dibuat ulang otomatis."
    );
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Gagal menjalankan rollback dummy:", error);
  process.exit(1);
});
