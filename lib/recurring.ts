import {
  RecurrenceFrequency,
  TransactionType,
} from "@/app/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { serializeMoney } from "@/lib/money";
import { getJakartaDateKey } from "@/lib/date";

const MAX_OCCURRENCES_PER_SYNC = 12;

export interface RecurringRuleItem {
  id: string;
  title: string;
  type: TransactionType;
  amount: number;
  adminFee: number;
  walletId: string;
  walletName: string;
  destinationWalletId: string | null;
  destinationWalletName: string | null;
  categoryId: string | null;
  categoryName: string | null;
  frequency: RecurrenceFrequency;
  interval: number;
  startDate: string;
  startDateKey: string;
  nextRunDate: string;
  nextRunDateKey: string;
  endDate: string | null;
  endDateKey: string | null;
  isActive: boolean;
  isDue: boolean;
  note: string | null;
  executedCount: number;
}

export interface RecurringOverview {
  items: RecurringRuleItem[];
  activeCount: number;
  pausedCount: number;
  dueCount: number;
}

/**
 * Mengonversi YYYY-MM-DD (WIB) ke jam 12:00:00+07:00 agar stabil dan tidak bergeser hari.
 */
export function jakartaNoonDate(dateKey: string): Date {
  return new Date(`${dateKey}T12:00:00+07:00`);
}

/**
 * Menambahkan interval kalender ke tanggal YYYY-MM-DD secara presisi
 * (termasuk clamping akhir bulan, mis. 31 Jan + 1 bulan -> 28/29 Feb).
 */
export function addRecurrenceInterval(
  dateKey: string,
  frequency: RecurrenceFrequency,
  interval: number
): string {
  const [yStr, mStr, dStr] = dateKey.split("-");
  const year = Number(yStr);
  const month = Number(mStr); // 1-12
  const day = Number(dStr);
  const step = Math.max(1, interval);

  if (frequency === RecurrenceFrequency.DAILY) {
    const dt = new Date(Date.UTC(year, month - 1, day + step));
    return formatUtcDateKey(dt);
  }

  if (frequency === RecurrenceFrequency.WEEKLY) {
    const dt = new Date(Date.UTC(year, month - 1, day + step * 7));
    return formatUtcDateKey(dt);
  }

  if (frequency === RecurrenceFrequency.MONTHLY) {
    const targetMonthIndex = month - 1 + step;
    const targetYear = year + Math.floor(targetMonthIndex / 12);
    const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12; // 0-11
    const lastDayOfMonth = new Date(
      Date.UTC(targetYear, normalizedMonth + 1, 0)
    ).getUTCDate();
    const clampedDay = Math.min(day, lastDayOfMonth);
    const dt = new Date(Date.UTC(targetYear, normalizedMonth, clampedDay));
    return formatUtcDateKey(dt);
  }

  // YEARLY
  const targetYear = year + step;
  const lastDayOfMonth = new Date(
    Date.UTC(targetYear, month, 0)
  ).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfMonth);
  const dt = new Date(Date.UTC(targetYear, month - 1, clampedDay));
  return formatUtcDateKey(dt);
}

function formatUtcDateKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Menjalankan seluruh jadwal transaksi berulang yang sudah jatuh tempo secara idempoten.
 * Menggunakan unique constraint `[recurringRuleId, recurringOccurrenceDate]` + `skipDuplicates: true`
 * sehingga aman dipanggil berulang atau bersamaan tanpa duplikasi transaksi.
 */
export async function syncDueRecurringRules(
  userId?: string
): Promise<{ processedRules: number; createdTransactions: number }> {
  const todayKey = getJakartaDateKey(new Date());
  const endOfTodayWib = new Date(`${todayKey}T23:59:59+07:00`);

  const dueRules = await prisma.recurringRule.findMany({
    where: {
      ...(userId ? { userId } : {}),
      isActive: true,
      nextRunDate: { lte: endOfTodayWib },
    },
    orderBy: { nextRunDate: "asc" },
    take: 100,
  });

  if (dueRules.length === 0) {
    return { processedRules: 0, createdTransactions: 0 };
  }

  let processedRules = 0;
  let createdTransactions = 0;

  for (const rule of dueRules) {
    const endDateKey = rule.endDate ? getJakartaDateKey(rule.endDate) : null;
    let cursorKey = getJakartaDateKey(rule.nextRunDate);
    let iterations = 0;

    const occurrencesToCreate: Date[] = [];

    while (
      cursorKey <= todayKey &&
      iterations < MAX_OCCURRENCES_PER_SYNC &&
      (!endDateKey || cursorKey <= endDateKey)
    ) {
      occurrencesToCreate.push(jakartaNoonDate(cursorKey));
      cursorKey = addRecurrenceInterval(
        cursorKey,
        rule.frequency,
        rule.interval
      );
      iterations += 1;
    }

    const shouldDeactivate = Boolean(endDateKey && cursorKey > endDateKey);

    try {
      const createdCount = await prisma.$transaction(async (tx) => {
        let inserted = 0;
        if (occurrencesToCreate.length > 0) {
          const res = await tx.transaction.createMany({
            data: occurrencesToCreate.map((occurrenceDate) => ({
              userId: rule.userId,
              type: rule.type,
              amount: rule.amount,
              adminFee:
                rule.type === TransactionType.TRANSFER
                  ? rule.adminFee
                  : BigInt(0),
              walletId: rule.walletId,
              destinationWalletId:
                rule.type === TransactionType.TRANSFER
                  ? rule.destinationWalletId
                  : null,
              categoryId:
                rule.type === TransactionType.TRANSFER ? null : rule.categoryId,
              note: rule.note ? `${rule.title} — ${rule.note}` : rule.title,
              occurredAt: occurrenceDate,
              recurringRuleId: rule.id,
              recurringOccurrenceDate: occurrenceDate,
            })),
            skipDuplicates: true,
          });
          inserted = res.count;
        }

        await tx.recurringRule.update({
          where: { id: rule.id },
          data: {
            nextRunDate: jakartaNoonDate(cursorKey),
            ...(shouldDeactivate ? { isActive: false } : {}),
          },
        });

        return inserted;
      });

      processedRules += 1;
      createdTransactions += createdCount;
    } catch (error) {
      console.error(`Gagal sinkronisasi jadwal berulang ${rule.id}:`, error);
    }
  }

  return { processedRules, createdTransactions };
}

export async function getRecurringRulesOverview(
  userId: string
): Promise<RecurringOverview> {
  const todayKey = getJakartaDateKey(new Date());

  const rules = await prisma.recurringRule.findMany({
    where: { userId },
    orderBy: [{ isActive: "desc" }, { nextRunDate: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      title: true,
      type: true,
      amount: true,
      adminFee: true,
      walletId: true,
      destinationWalletId: true,
      categoryId: true,
      frequency: true,
      interval: true,
      startDate: true,
      nextRunDate: true,
      endDate: true,
      isActive: true,
      note: true,
      wallet: { select: { name: true } },
      destinationWallet: { select: { name: true } },
      category: { select: { name: true } },
      _count: { select: { transactions: true } },
    },
  });

  let activeCount = 0;
  let pausedCount = 0;
  let dueCount = 0;

  const items: RecurringRuleItem[] = rules.map((rule) => {
    const startDateKey = getJakartaDateKey(rule.startDate);
    const nextRunDateKey = getJakartaDateKey(rule.nextRunDate);
    const endDateKey = rule.endDate ? getJakartaDateKey(rule.endDate) : null;
    const isDue = rule.isActive && nextRunDateKey <= todayKey;

    if (rule.isActive) {
      activeCount += 1;
    } else {
      pausedCount += 1;
    }
    if (isDue) {
      dueCount += 1;
    }

    return {
      id: rule.id,
      title: rule.title,
      type: rule.type,
      amount: serializeMoney(rule.amount),
      adminFee: serializeMoney(rule.adminFee),
      walletId: rule.walletId,
      walletName: rule.wallet.name,
      destinationWalletId: rule.destinationWalletId,
      destinationWalletName: rule.destinationWallet?.name ?? null,
      categoryId: rule.categoryId,
      categoryName: rule.category?.name ?? null,
      frequency: rule.frequency,
      interval: rule.interval,
      startDate: rule.startDate.toISOString(),
      startDateKey,
      nextRunDate: rule.nextRunDate.toISOString(),
      nextRunDateKey,
      endDate: rule.endDate ? rule.endDate.toISOString() : null,
      endDateKey,
      isActive: rule.isActive,
      isDue,
      note: rule.note,
      executedCount: rule._count.transactions,
    };
  });

  return {
    items,
    activeCount,
    pausedCount,
    dueCount,
  };
}
