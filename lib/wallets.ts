import { TransactionType, WalletType } from "@/app/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { serializeMoney } from "@/lib/money";

export interface WalletWithBalance {
  id: string;
  name: string;
  type: WalletType;
  institution: string | null;
  initialBalance: number;
  balance: number;
  isArchived: boolean;
  sortOrder: number;
  transactionCount: number;
  canDelete: boolean;
}

export interface WalletsOverview {
  wallets: WalletWithBalance[];
  archivedWallets: WalletWithBalance[];
  totalBalance: number;
  totalsByType: Record<WalletType, number>;
}

/**
 * Single Source of Truth perhitungan saldo dompet.
 * Saldo = initialBalance + INCOME - EXPENSE - TRANSFER keluar (amount + adminFee) + TRANSFER masuk (amount).
 */
export async function getWalletsWithBalances(
  userId: string,
  options: { includeArchived?: boolean } = {}
): Promise<WalletsOverview> {
  const { includeArchived = false } = options;

  const [wallets, primaryAgg, incomingTransferAgg] = await Promise.all([
    prisma.wallet.findMany({
      where: {
        userId,
        ...(includeArchived ? {} : { isArchived: false }),
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        name: true,
        type: true,
        institution: true,
        initialBalance: true,
        isArchived: true,
        sortOrder: true,
        _count: {
          select: {
            transactions: true,
            incomingTransfers: true,
            recurringSourceRules: true,
            recurringDestRules: true,
          },
        },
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
  const totalsByTypeBigInt: Record<WalletType, bigint> = {
    CASH: BigInt(0),
    BANK: BigInt(0),
    EWALLET: BigInt(0),
  };

  const activeWallets: WalletWithBalance[] = [];
  const archivedWallets: WalletWithBalance[] = [];

  for (const wallet of wallets) {
    const balanceBigInt =
      wallet.initialBalance + (deltaByWallet.get(wallet.id) ?? BigInt(0));

    const transactionCount =
      wallet._count.transactions + wallet._count.incomingTransfers;
    const recurringCount =
      wallet._count.recurringSourceRules + wallet._count.recurringDestRules;

    const item: WalletWithBalance = {
      id: wallet.id,
      name: wallet.name,
      type: wallet.type,
      institution: wallet.institution,
      initialBalance: serializeMoney(wallet.initialBalance),
      balance: serializeMoney(balanceBigInt),
      isArchived: wallet.isArchived,
      sortOrder: wallet.sortOrder,
      transactionCount,
      canDelete: transactionCount === 0 && recurringCount === 0,
    };

    if (wallet.isArchived) {
      archivedWallets.push(item);
    } else {
      activeWallets.push(item);
      totalBalanceBigInt += balanceBigInt;
      totalsByTypeBigInt[wallet.type] += balanceBigInt;
    }
  }

  return {
    wallets: activeWallets,
    archivedWallets,
    totalBalance: serializeMoney(totalBalanceBigInt),
    totalsByType: {
      CASH: serializeMoney(totalsByTypeBigInt.CASH),
      BANK: serializeMoney(totalsByTypeBigInt.BANK),
      EWALLET: serializeMoney(totalsByTypeBigInt.EWALLET),
    },
  };
}
