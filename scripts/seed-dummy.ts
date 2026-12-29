import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../app/generated/prisma/client";
import {
  CategoryType,
  DebtStatus,
  DebtType,
  RecurrenceFrequency,
  TransactionType,
  WalletType,
} from "../app/generated/prisma/enums";

const TARGET_EMAIL = "224260064.mhs@stmikjabar.ac.id";
const MONTHS_BACK = 24; // 2 tahun ke belakang sampai bulan ini

// PRNG deterministik sederhana agar data dummy rapi & konsisten setiap kali dijalankan
function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function wibDate(year: number, month: number, day: number, hour = 12, minute = 0): Date {
  const maxDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const safeDay = Math.max(1, Math.min(day, maxDay));
  const y = String(year).padStart(4, "0");
  const m = String(month).padStart(2, "0");
  const d = String(safeDay).padStart(2, "0");
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return new Date(`${y}-${m}-${d}T${hh}:${mm}:00+07:00`);
}

function getJakartaNowParts(): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  return {
    year: Number(parts.find((p) => p.type === "year")?.value ?? 2026),
    month: Number(parts.find((p) => p.type === "month")?.value ?? 12),
    day: Number(parts.find((p) => p.type === "day")?.value ?? 1),
  };
}

function shiftMonth(
  year: number,
  month: number,
  delta: number
): { year: number; month: number } {
  const total = year * 12 + (month - 1) + delta;
  return {
    year: Math.floor(total / 12),
    month: ((total % 12) + 12) % 12 + 1,
  };
}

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
      throw new Error(
        `User dengan email "${TARGET_EMAIL}" belum ditemukan di tabel User. Silakan login Google sekali dulu di aplikasi agar akun terbuat, lalu jalankan ulang script ini.`
      );
    }

    const userId = user.id;
    console.log(`User ditemukan: ${user.name ?? "(tanpa nama)"} (${userId})`);
    console.log("Membersihkan data keuangan lama milik user ini (akun & sesi login tetap aman)...");

    // Hapus data keuangan lama milik user ini dalam urutan FK yang aman
    await prisma.$transaction([
      prisma.transaction.deleteMany({ where: { userId } }),
      prisma.debtPayment.deleteMany({ where: { userId } }),
      prisma.debt.deleteMany({ where: { userId } }),
      prisma.monthlyBudget.deleteMany({ where: { userId } }),
      prisma.recurringRule.deleteMany({ where: { userId } }),
      prisma.wallet.deleteMany({ where: { userId } }),
      prisma.category.deleteMany({ where: { userId } }),
    ]);

    // =========================================================================
    // 1. Seed Wallets (5 aktif + 1 arsip)
    // =========================================================================
    console.log("Membuat dompet...");
    const [wTunai, wBca, wMandiri, wGopay, wDana] = await Promise.all([
      prisma.wallet.create({
        data: {
          userId,
          name: "Dompet Tunai",
          type: WalletType.CASH,
          initialBalance: BigInt(750_000),
          sortOrder: 0,
        },
      }),
      prisma.wallet.create({
        data: {
          userId,
          name: "BCA Utama",
          type: WalletType.BANK,
          institution: "BCA",
          initialBalance: BigInt(8_500_000),
          sortOrder: 1,
        },
      }),
      prisma.wallet.create({
        data: {
          userId,
          name: "Mandiri Tabungan",
          type: WalletType.BANK,
          institution: "Mandiri",
          initialBalance: BigInt(12_000_000),
          sortOrder: 2,
        },
      }),
      prisma.wallet.create({
        data: {
          userId,
          name: "GoPay",
          type: WalletType.EWALLET,
          institution: "GoPay",
          initialBalance: BigInt(450_000),
          sortOrder: 3,
        },
      }),
      prisma.wallet.create({
        data: {
          userId,
          name: "DANA",
          type: WalletType.EWALLET,
          institution: "DANA",
          initialBalance: BigInt(300_000),
          sortOrder: 4,
        },
      }),
      // Dompet diarsipkan (untuk tes tampilan arsip)
      prisma.wallet.create({
        data: {
          userId,
          name: "OVO Lama",
          type: WalletType.EWALLET,
          institution: "OVO",
          initialBalance: BigInt(125_000),
          isArchived: true,
          sortOrder: 5,
        },
      }),
    ]);

    // =========================================================================
    // 2. Seed Categories (14 bawaan + 2 kustom aktif + 1 arsip)
    // =========================================================================
    console.log("Membuat kategori...");
    const categorySpecs: Array<{
      key: string;
      name: string;
      type: CategoryType;
      icon: string;
      isDefault: boolean;
      isArchived?: boolean;
    }> = [
      // Pemasukan
      { key: "gaji", name: "Gaji", type: CategoryType.INCOME, icon: "briefcase", isDefault: true },
      { key: "bonus", name: "Bonus", type: CategoryType.INCOME, icon: "gift", isDefault: true },
      { key: "freelance", name: "Freelance", type: CategoryType.INCOME, icon: "laptop", isDefault: true },
      { key: "investasi", name: "Investasi", type: CategoryType.INCOME, icon: "trending-up", isDefault: true },
      { key: "masukLain", name: "Lainnya", type: CategoryType.INCOME, icon: "plus-circle", isDefault: true },
      { key: "dividen", name: "Dividen", type: CategoryType.INCOME, icon: "wallet", isDefault: false },

      // Pengeluaran
      { key: "makan", name: "Makan & Minum", type: CategoryType.EXPENSE, icon: "utensils", isDefault: true },
      { key: "transport", name: "Transportasi", type: CategoryType.EXPENSE, icon: "car", isDefault: true },
      { key: "belanja", name: "Belanja", type: CategoryType.EXPENSE, icon: "shopping-bag", isDefault: true },
      { key: "tagihan", name: "Tagihan & Utilitas", type: CategoryType.EXPENSE, icon: "receipt", isDefault: true },
      { key: "kesehatan", name: "Kesehatan", type: CategoryType.EXPENSE, icon: "heart-pulse", isDefault: true },
      { key: "hiburan", name: "Hiburan", type: CategoryType.EXPENSE, icon: "film", isDefault: true },
      { key: "pendidikan", name: "Pendidikan", type: CategoryType.EXPENSE, icon: "graduation-cap", isDefault: true },
      { key: "admin", name: "Biaya Admin", type: CategoryType.EXPENSE, icon: "landmark", isDefault: true },
      { key: "keluarLain", name: "Lainnya", type: CategoryType.EXPENSE, icon: "tag", isDefault: true },
      { key: "kopi", name: "Kopi & Nongkrong", type: CategoryType.EXPENSE, icon: "coffee", isDefault: false },
      { key: "hobiLama", name: "Hobi Lama", type: CategoryType.EXPENSE, icon: "tag", isDefault: false, isArchived: true },
    ];

    const catByKey = new Map<string, string>();
    for (const spec of categorySpecs) {
      const created = await prisma.category.create({
        data: {
          userId,
          name: spec.name,
          type: spec.type,
          icon: spec.icon,
          isDefault: spec.isDefault,
          isArchived: Boolean(spec.isArchived),
        },
        select: { id: true },
      });
      catByKey.set(spec.key, created.id);
    }

    const cat = (key: string) => {
      const id = catByKey.get(key);
      if (!id) throw new Error(`Kategori ${key} tidak ditemukan`);
      return id;
    };

    // =========================================================================
    // 3. Seed Recurring Rules (3 aktif + 1 dijeda)
    // =========================================================================
    console.log("Membuat jadwal transaksi berulang...");
    const now = getJakartaNowParts();
    const nextMonth = shiftMonth(now.year, now.month, 1);
    const startOneYearAgo = shiftMonth(now.year, now.month, -12);

    const [recGaji, recInternet, recTabungan] = await Promise.all([
      prisma.recurringRule.create({
        data: {
          userId,
          title: "Gaji Bulanan",
          type: TransactionType.INCOME,
          amount: BigInt(9_200_000),
          adminFee: BigInt(0),
          walletId: wBca.id,
          categoryId: cat("gaji"),
          frequency: RecurrenceFrequency.MONTHLY,
          interval: 1,
          startDate: wibDate(startOneYearAgo.year, startOneYearAgo.month, 25),
          nextRunDate: wibDate(nextMonth.year, nextMonth.month, 25),
          isActive: true,
          note: "Transfer payroll perusahaan",
        },
      }),
      prisma.recurringRule.create({
        data: {
          userId,
          title: "Internet & WiFi Rumah",
          type: TransactionType.EXPENSE,
          amount: BigInt(385_000),
          adminFee: BigInt(0),
          walletId: wBca.id,
          categoryId: cat("tagihan"),
          frequency: RecurrenceFrequency.MONTHLY,
          interval: 1,
          startDate: wibDate(startOneYearAgo.year, startOneYearAgo.month, 5),
          nextRunDate: wibDate(nextMonth.year, nextMonth.month, 5),
          isActive: true,
          note: "Tagihan bulanan fiber optik",
        },
      }),
      prisma.recurringRule.create({
        data: {
          userId,
          title: "Tabungan Rutin Bulanan",
          type: TransactionType.TRANSFER,
          amount: BigInt(1_500_000),
          adminFee: BigInt(2_500),
          walletId: wBca.id,
          destinationWalletId: wMandiri.id,
          frequency: RecurrenceFrequency.MONTHLY,
          interval: 1,
          startDate: wibDate(startOneYearAgo.year, startOneYearAgo.month, 26),
          nextRunDate: wibDate(nextMonth.year, nextMonth.month, 26),
          isActive: true,
          note: "Alokasi dana darurat",
        },
      }),
      prisma.recurringRule.create({
        data: {
          userId,
          title: "Keanggotaan Gym",
          type: TransactionType.EXPENSE,
          amount: BigInt(300_000),
          adminFee: BigInt(0),
          walletId: wGopay.id,
          categoryId: cat("kesehatan"),
          frequency: RecurrenceFrequency.MONTHLY,
          interval: 1,
          startDate: wibDate(startOneYearAgo.year, startOneYearAgo.month, 10),
          nextRunDate: wibDate(nextMonth.year, nextMonth.month, 10),
          isActive: false,
          note: "Dijeda sementara",
        },
      }),
    ]);

    // =========================================================================
    // 4. Seed Transactions (24 bulan: dari 2 tahun lalu hingga hari ini)
    // =========================================================================
    console.log("Menyiapkan transaksi 24 bulan (2 tahun terakhir)...");
    const rng = createRng(20261229);
    const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];
    const randStep = (min: number, max: number, step = 5_000) => {
      const steps = Math.floor((max - min) / step);
      return min + Math.floor(rng() * (steps + 1)) * step;
    };

    const makanNotes = [
      "Makan siang kantor",
      "Warteg & es teh",
      "Belanja sayur & bahan masak",
      "Makan malam keluarga",
      "Sarapan bubur ayam",
      "Nasi padang",
      "Ayam bakar & lalapan",
      "Pesan makanan online",
    ];
    const transportNotes = [
      "Isi bensin motor",
      "Ojek online ke kantor",
      "Parkir & tol harian",
      "Servis rutin motor",
      "Top up kartu transportasi",
    ];
    const belanjaNotes = [
      "Kebutuhan rumah tangga",
      "Belanja bulanan minimarket",
      "Perlengkapan kerja",
      "Pakaian & aksesoris",
      "Sabun & perlengkapan mandi",
    ];
    const kopiNotes = [
      "Kopi susu gula aren",
      "Nongkrong bareng teman",
      "Es kopi kerja di kafe",
      "Matcha latte sore",
    ];
    const hiburanNotes = [
      "Nonton bioskop",
      "Langganan streaming musik",
      "Langganan streaming film",
      "Jalan-jalan akhir pekan",
    ];

    const transactionsData: Array<{
      userId: string;
      type: TransactionType;
      amount: bigint;
      adminFee: bigint;
      walletId: string;
      destinationWalletId?: string | null;
      categoryId?: string | null;
      note: string;
      occurredAt: Date;
      recurringRuleId?: string | null;
      recurringOccurrenceDate?: Date | null;
      excludeFromStats?: boolean;
    }> = [];

    for (let offset = -(MONTHS_BACK - 1); offset <= 0; offset++) {
      const { year, month } = shiftMonth(now.year, now.month, offset);
      const isCurrentMonth = offset === 0;
      const maxDayAllowed = isCurrentMonth ? Math.max(1, now.day) : 28;
      const monthIndex = offset + (MONTHS_BACK - 1); // 0..23

      // Kenaikan gaji bertahap selama 2 tahun (Rp 7.8jt -> Rp 9.2jt)
      const baseSalary =
        monthIndex < 8
          ? 7_800_000
          : monthIndex < 16
            ? 8_500_000
            : 9_200_000;

      // 1) Gaji bulanan (tanggal 25 atau disesuaikan jika bulan ini belum tgl 25)
      const salaryDay = Math.min(25, maxDayAllowed);
      const salaryDate = wibDate(year, month, salaryDay, 9, 0);
      transactionsData.push({
        userId,
        type: TransactionType.INCOME,
        amount: BigInt(baseSalary),
        adminFee: BigInt(0),
        walletId: wBca.id,
        categoryId: cat("gaji"),
        note: "Gaji bulanan",
        occurredAt: salaryDate,
        recurringRuleId: monthIndex >= 12 ? recGaji.id : null,
        recurringOccurrenceDate: monthIndex >= 12 ? salaryDate : null,
      });

      // 2) Freelance (sekitar 60% bulan ada pemasukan freelance)
      if (rng() < 0.6 || isCurrentMonth) {
        transactionsData.push({
          userId,
          type: TransactionType.INCOME,
          amount: BigInt(randStep(1_200_000, 3_400_000, 100_000)),
          adminFee: BigInt(0),
          walletId: pick([wBca.id, wDana.id]),
          categoryId: cat("freelance"),
          note: pick([
            "Proyek desain antarmuka",
            "Jasa pembuatan landing page",
            "Konsultasi pengembangan web",
            "Maintenance website klien",
          ]),
          occurredAt: wibDate(year, month, Math.min(18, maxDayAllowed), 15, 30),
        });
      }

      // 3) Bonus (bulan April/THR dan Desember/akhir tahun)
      if (month === 4 || month === 12) {
        transactionsData.push({
          userId,
          type: TransactionType.INCOME,
          amount: BigInt(month === 4 ? 4_500_000 : 3_000_000),
          adminFee: BigInt(0),
          walletId: wBca.id,
          categoryId: cat("bonus"),
          note: month === 4 ? "Tunjangan hari raya" : "Bonus akhir tahun",
          occurredAt: wibDate(year, month, Math.min(15, maxDayAllowed), 10, 0),
        });
      }

      // 4) Dividen / Investasi (tiap kuartal)
      if (month % 3 === 0) {
        transactionsData.push({
          userId,
          type: TransactionType.INCOME,
          amount: BigInt(randStep(350_000, 850_000, 25_000)),
          adminFee: BigInt(0),
          walletId: wMandiri.id,
          categoryId: cat("dividen"),
          note: "Imbal hasil reksa dana & dividen",
          occurredAt: wibDate(year, month, Math.min(12, maxDayAllowed), 11, 15),
        });
      }

      // 5) Tagihan rutin (Listrik, Internet, Kos/Sewa)
      const internetDate = wibDate(year, month, Math.min(5, maxDayAllowed), 8, 30);
      transactionsData.push({
        userId,
        type: TransactionType.EXPENSE,
        amount: BigInt(385_000),
        adminFee: BigInt(0),
        walletId: wBca.id,
        categoryId: cat("tagihan"),
        note: "Internet & WiFi Rumah",
        occurredAt: internetDate,
        recurringRuleId: monthIndex >= 12 ? recInternet.id : null,
        recurringOccurrenceDate: monthIndex >= 12 ? internetDate : null,
      });

      transactionsData.push({
        userId,
        type: TransactionType.EXPENSE,
        amount: BigInt(randStep(280_000, 420_000, 10_000)),
        adminFee: BigInt(0),
        walletId: wBca.id,
        categoryId: cat("tagihan"),
        note: "Token listrik & air PDAM",
        occurredAt: wibDate(year, month, Math.min(7, maxDayAllowed), 10, 0),
      });

      transactionsData.push({
        userId,
        type: TransactionType.EXPENSE,
        amount: BigInt(1_600_000),
        adminFee: BigInt(0),
        walletId: wBca.id,
        categoryId: cat("tagihan"),
        note: "Sewa tempat tinggal bulanan",
        occurredAt: wibDate(year, month, Math.min(2, maxDayAllowed), 9, 15),
      });

      // 6) Transfer antar dompet (tabungan & top-up e-wallet)
      const saveDate = wibDate(year, month, Math.min(26, maxDayAllowed), 13, 0);
      transactionsData.push({
        userId,
        type: TransactionType.TRANSFER,
        amount: BigInt(1_500_000),
        adminFee: BigInt(2_500),
        walletId: wBca.id,
        destinationWalletId: wMandiri.id,
        note: "Tabungan Rutin Bulanan",
        occurredAt: saveDate,
        recurringRuleId: monthIndex >= 12 ? recTabungan.id : null,
        recurringOccurrenceDate: monthIndex >= 12 ? saveDate : null,
      });

      transactionsData.push({
        userId,
        type: TransactionType.TRANSFER,
        amount: BigInt(800_000),
        adminFee: BigInt(1_000),
        walletId: wBca.id,
        destinationWalletId: wGopay.id,
        note: "Top up GoPay operasional",
        occurredAt: wibDate(year, month, Math.min(4, maxDayAllowed), 8, 0),
      });

      transactionsData.push({
        userId,
        type: TransactionType.TRANSFER,
        amount: BigInt(500_000),
        adminFee: BigInt(0),
        walletId: wBca.id,
        destinationWalletId: wTunai.id,
        note: "Tarik tunai ATM BCA",
        occurredAt: wibDate(year, month, Math.min(10, maxDayAllowed), 17, 20),
      });

      // 7) Pengeluaran harian (Makan, Transport, Belanja, Kopi, Hiburan, Kesehatan, Pendidikan)
      if (!isCurrentMonth) {
        // Bulan-bulan historis (23 bulan ke belakang)
        for (let i = 0; i < 6; i++) {
          transactionsData.push({
            userId,
            type: TransactionType.EXPENSE,
            amount: BigInt(randStep(180_000, 340_000, 5_000)),
            adminFee: BigInt(0),
            walletId: pick([wGopay.id, wTunai.id, wDana.id, wBca.id]),
            categoryId: cat("makan"),
            note: pick(makanNotes),
            occurredAt: wibDate(year, month, 3 + i * 4, 12 + (i % 6), 15),
          });
        }

        for (let i = 0; i < 3; i++) {
          transactionsData.push({
            userId,
            type: TransactionType.EXPENSE,
            amount: BigInt(randStep(90_000, 210_000, 5_000)),
            adminFee: BigInt(0),
            walletId: pick([wGopay.id, wTunai.id]),
            categoryId: cat("transport"),
            note: pick(transportNotes),
            occurredAt: wibDate(year, month, 4 + i * 8, 8, 45),
          });
        }

        for (let i = 0; i < 2; i++) {
          transactionsData.push({
            userId,
            type: TransactionType.EXPENSE,
            amount: BigInt(randStep(220_000, 520_000, 10_000)),
            adminFee: BigInt(0),
            walletId: pick([wBca.id, wDana.id]),
            categoryId: cat("belanja"),
            note: pick(belanjaNotes),
            occurredAt: wibDate(year, month, 9 + i * 11, 16, 10),
          });
        }

        for (let i = 0; i < 2; i++) {
          transactionsData.push({
            userId,
            type: TransactionType.EXPENSE,
            amount: BigInt(randStep(65_000, 145_000, 5_000)),
            adminFee: BigInt(0),
            walletId: pick([wGopay.id, wDana.id]),
            categoryId: cat("kopi"),
            note: pick(kopiNotes),
            occurredAt: wibDate(year, month, 6 + i * 12, 16, 30),
          });
        }

        transactionsData.push({
          userId,
          type: TransactionType.EXPENSE,
          amount: BigInt(randStep(150_000, 380_000, 10_000)),
          adminFee: BigInt(0),
          walletId: pick([wGopay.id, wBca.id]),
          categoryId: cat("hiburan"),
          note: pick(hiburanNotes),
          occurredAt: wibDate(year, month, 20, 19, 30),
        });

        if (rng() < 0.45) {
          transactionsData.push({
            userId,
            type: TransactionType.EXPENSE,
            amount: BigInt(randStep(120_000, 350_000, 10_000)),
            adminFee: BigInt(0),
            walletId: wBca.id,
            categoryId: cat("kesehatan"),
            note: pick(["Vitamin & apotek", "Periksa gigi rutin", "Klinik umum"]),
            occurredAt: wibDate(year, month, 14, 11, 0),
          });
        }

        if (rng() < 0.35) {
          transactionsData.push({
            userId,
            type: TransactionType.EXPENSE,
            amount: BigInt(randStep(150_000, 450_000, 25_000)),
            adminFee: BigInt(0),
            walletId: wBca.id,
            categoryId: cat("pendidikan"),
            note: pick(["Buku teknis & referensi", "Kursus online bulanan", "E-book pemrograman"]),
            occurredAt: wibDate(year, month, 16, 20, 0),
          });
        }
      } else {
        // Bulan berjalan: disusun presisi agar semua status anggaran & grup "Hari Ini" / "Kemarin" terlihat!
        const today = Math.max(1, now.day);
        const yesterday = Math.max(1, now.day - 1);

        // Makan & Minum: total Rp 1.580.000 dari batas Rp 1.800.000 (88% -> warning amber!)
        const currentMakan = [
          { day: Math.min(3, today), amount: 340_000, wallet: wBca.id, note: "Belanja sayur & bahan masak mingguan" },
          { day: Math.min(8, today), amount: 295_000, wallet: wGopay.id, note: "Makan siang kantor & pesan online" },
          { day: Math.min(14, today), amount: 365_000, wallet: wBca.id, note: "Makan malam keluarga akhir pekan" },
          { day: Math.min(21, today), amount: 325_000, wallet: wDana.id, note: "Belanja bahan dapur & buah" },
          { day: yesterday, amount: 170_000, wallet: wGopay.id, note: "Makan siang & makan malam" },
          { day: today, amount: 85_000, wallet: wTunai.id, note: "Sarapan & makan siang hari ini" },
        ];
        for (const item of currentMakan) {
          transactionsData.push({
            userId,
            type: TransactionType.EXPENSE,
            amount: BigInt(item.amount),
            adminFee: BigInt(0),
            walletId: item.wallet,
            categoryId: cat("makan"),
            note: item.note,
            occurredAt: wibDate(year, month, item.day, 12, 30),
          });
        }

        // Hiburan: total Rp 455.000 dari batas Rp 400.000 (114% -> exceeded merah bata!)
        transactionsData.push(
          {
            userId,
            type: TransactionType.EXPENSE,
            amount: BigInt(185_000),
            adminFee: BigInt(0),
            walletId: wGopay.id,
            categoryId: cat("hiburan"),
            note: "Langganan streaming film & musik",
            occurredAt: wibDate(year, month, Math.min(6, today), 19, 0),
          },
          {
            userId,
            type: TransactionType.EXPENSE,
            amount: BigInt(270_000),
            adminFee: BigInt(0),
            walletId: wBca.id,
            categoryId: cat("hiburan"),
            note: "Tiket bioskop & makan ringan akhir pekan",
            occurredAt: wibDate(year, month, Math.min(19, today), 20, 15),
          }
        );

        // Transportasi: total Rp 320.000 dari batas Rp 600.000 (53% -> safe)
        transactionsData.push(
          {
            userId,
            type: TransactionType.EXPENSE,
            amount: BigInt(140_000),
            adminFee: BigInt(0),
            walletId: wTunai.id,
            categoryId: cat("transport"),
            note: "Isi bensin & parkir",
            occurredAt: wibDate(year, month, Math.min(11, today), 8, 15),
          },
          {
            userId,
            type: TransactionType.EXPENSE,
            amount: BigInt(180_000),
            adminFee: BigInt(0),
            walletId: wGopay.id,
            categoryId: cat("transport"),
            note: "Ojek online & tol",
            occurredAt: wibDate(year, month, yesterday, 18, 0),
          }
        );

        // Belanja: total Rp 540.000 dari batas Rp 1.000.000 (54% -> safe)
        transactionsData.push({
          userId,
          type: TransactionType.EXPENSE,
          amount: BigInt(540_000),
          adminFee: BigInt(0),
          walletId: wBca.id,
          categoryId: cat("belanja"),
          note: "Kebutuhan bulanan rumah tangga",
          occurredAt: wibDate(year, month, Math.min(13, today), 16, 45),
        });

        // Kopi & Nongkrong: total Rp 145.000 dari batas Rp 300.000 (48% -> safe)
        transactionsData.push(
          {
            userId,
            type: TransactionType.EXPENSE,
            amount: BigInt(95_000),
            adminFee: BigInt(0),
            walletId: wDana.id,
            categoryId: cat("kopi"),
            note: "Nongkrong bareng teman",
            occurredAt: wibDate(year, month, Math.min(17, today), 17, 0),
          },
          {
            userId,
            type: TransactionType.EXPENSE,
            amount: BigInt(50_000),
            adminFee: BigInt(0),
            walletId: wGopay.id,
            categoryId: cat("kopi"),
            note: "Kopi susu sore",
            occurredAt: wibDate(year, month, today, 15, 20),
          }
        );

        // Kesehatan & Pendidikan
        transactionsData.push(
          {
            userId,
            type: TransactionType.EXPENSE,
            amount: BigInt(165_000),
            adminFee: BigInt(0),
            walletId: wBca.id,
            categoryId: cat("kesehatan"),
            note: "Vitamin & obat apotek",
            occurredAt: wibDate(year, month, Math.min(16, today), 13, 10),
          },
          {
            userId,
            type: TransactionType.EXPENSE,
            amount: BigInt(225_000),
            adminFee: BigInt(0),
            walletId: wBca.id,
            categoryId: cat("pendidikan"),
            note: "Langganan kursus online",
            occurredAt: wibDate(year, month, Math.min(9, today), 21, 0),
          }
        );
      }
    }

    await prisma.transaction.createMany({
      data: transactionsData,
    });
    console.log(`Berhasil membuat ${transactionsData.length} transaksi.`);

    // =========================================================================
    // 5. Seed Monthly Budgets (6 bulan terakhir termasuk bulan ini)
    // =========================================================================
    console.log("Membuat batas anggaran bulanan (6 bulan terakhir)...");
    const budgetTemplates = [
      { key: "makan", limit: 1_800_000 },
      { key: "tagihan", limit: 2_500_000 },
      { key: "belanja", limit: 1_000_000 },
      { key: "transport", limit: 600_000 },
      { key: "hiburan", limit: 400_000 },
      { key: "kopi", limit: 300_000 },
    ];

    const budgetsData: Array<{
      userId: string;
      categoryId: string;
      year: number;
      month: number;
      limitAmount: bigint;
    }> = [];

    for (let offset = -5; offset <= 0; offset++) {
      const { year, month } = shiftMonth(now.year, now.month, offset);
      for (const tpl of budgetTemplates) {
        budgetsData.push({
          userId,
          categoryId: cat(tpl.key),
          year,
          month,
          limitAmount: BigInt(tpl.limit),
        });
      }
    }

    await prisma.monthlyBudget.createMany({
      data: budgetsData,
      skipDuplicates: true,
    });
    console.log(`Berhasil membuat ${budgetsData.length} data anggaran bulanan.`);

    // =========================================================================
    // 6. Seed Debts & DebtPayments (Utang & Piutang: Aktif, Overdue, Due Soon, Lunas)
    // =========================================================================
    console.log("Membuat data utang, piutang, dan riwayat cicilan...");
    const todayDate = wibDate(now.year, now.month, now.day, 12, 0);
    const daysFromNow = (d: number) =>
      new Date(todayDate.getTime() + d * 24 * 60 * 60 * 1000);

    // 6a) Utang Aktif - Lewat jatuh tempo (dengan 1 cicilan + mutasi dompet)
    const debtOverdue = await prisma.debt.create({
      data: {
        userId,
        type: DebtType.PAYABLE,
        counterpartyName: "Budi Santoso",
        principalAmount: BigInt(2_000_000),
        dueDate: daysFromNow(-5),
        note: "Talangan servis kendaraan",
        status: DebtStatus.ACTIVE,
        initialWalletId: wBca.id,
      },
    });
    await prisma.transaction.create({
      data: {
        userId,
        type: TransactionType.INCOME,
        amount: BigInt(2_000_000),
        adminFee: BigInt(0),
        walletId: wBca.id,
        debtId: debtOverdue.id,
        note: "Mutasi utang dari Budi Santoso — Talangan servis kendaraan",
        occurredAt: daysFromNow(-35),
        excludeFromStats: true,
      },
    });
    const pay1 = await prisma.debtPayment.create({
      data: {
        userId,
        debtId: debtOverdue.id,
        amount: BigInt(750_000),
        walletId: wBca.id,
        paidAt: daysFromNow(-15),
        note: "Cicilan pertama via transfer BCA",
      },
    });
    await prisma.transaction.create({
      data: {
        userId,
        type: TransactionType.EXPENSE,
        amount: BigInt(750_000),
        adminFee: BigInt(0),
        walletId: wBca.id,
        debtPaymentId: pay1.id,
        note: "Cicilan utang ke Budi Santoso — Cicilan pertama via transfer BCA",
        occurredAt: daysFromNow(-15),
        excludeFromStats: true,
      },
    });

    // 6b) Utang Aktif - Jatuh tempo segera (4 hari lagi)
    await prisma.debt.create({
      data: {
        userId,
        type: DebtType.PAYABLE,
        counterpartyName: "Toko Jaya Elektronik",
        principalAmount: BigInt(3_500_000),
        dueDate: daysFromNow(4),
        note: "Sisa cicilan monitor kerja",
        status: DebtStatus.ACTIVE,
      },
    });

    // 6c) Piutang Aktif - Sudah dicicil sebagian
    const receivableActive = await prisma.debt.create({
      data: {
        userId,
        type: DebtType.RECEIVABLE,
        counterpartyName: "Andi Pratama",
        principalAmount: BigInt(1_500_000),
        dueDate: daysFromNow(14),
        note: "Pinjaman biaya acara komunitas",
        status: DebtStatus.ACTIVE,
        initialWalletId: wBca.id,
      },
    });
    const pay2 = await prisma.debtPayment.create({
      data: {
        userId,
        debtId: receivableActive.id,
        amount: BigInt(500_000),
        walletId: wBca.id,
        paidAt: daysFromNow(-7),
        note: "Cicilan ke-1",
      },
    });
    await prisma.transaction.create({
      data: {
        userId,
        type: TransactionType.INCOME,
        amount: BigInt(500_000),
        adminFee: BigInt(0),
        walletId: wBca.id,
        debtPaymentId: pay2.id,
        note: "Cicilan piutang dari Andi Pratama — Cicilan ke-1",
        occurredAt: daysFromNow(-7),
        excludeFromStats: true,
      },
    });

    // 6d) Piutang Lunas (SETTLED)
    const receivableSettled = await prisma.debt.create({
      data: {
        userId,
        type: DebtType.RECEIVABLE,
        counterpartyName: "Rina Wijaya",
        principalAmount: BigInt(800_000),
        dueDate: daysFromNow(-30),
        note: "Patungan tiket kereta & hotel",
        status: DebtStatus.SETTLED,
      },
    });
    await prisma.debtPayment.createMany({
      data: [
        {
          userId,
          debtId: receivableSettled.id,
          amount: BigInt(400_000),
          paidAt: daysFromNow(-45),
          note: "Pembayaran tahap 1",
        },
        {
          userId,
          debtId: receivableSettled.id,
          amount: BigInt(400_000),
          paidAt: daysFromNow(-32),
          note: "Pelunasan",
        },
      ],
    });

    // 6e) Utang Lunas (SETTLED)
    const payableSettled = await prisma.debt.create({
      data: {
        userId,
        type: DebtType.PAYABLE,
        counterpartyName: "Dedi Kurniawan",
        principalAmount: BigInt(500_000),
        dueDate: daysFromNow(-60),
        note: "Pinjaman darurat",
        status: DebtStatus.SETTLED,
      },
    });
    await prisma.debtPayment.create({
      data: {
        userId,
        debtId: payableSettled.id,
        amount: BigInt(500_000),
        paidAt: daysFromNow(-62),
        note: "Lunas penuh",
      },
    });

    console.log("Selesai! Seluruh tabel berhasil diisi data dummy 2 tahun.");
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Gagal menjalankan seed dummy:", error);
  process.exit(1);
});
