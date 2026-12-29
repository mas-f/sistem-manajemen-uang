import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TransactionType } from "@/app/generated/prisma/enums";
import { auth } from "@/auth";
import {
  getHistoryPageData,
  getTransactionFormOptions,
  type TransactionFormOptions,
} from "@/lib/transactions";
import { formatJakartaMonthYear, getJakartaYearMonth } from "@/lib/date";
import { AppShell } from "@/components/app-shell";
import { HistoryView } from "@/components/history-view";
import { HistorySkeleton } from "@/components/history-skeleton";
import { ContentLoadingSpinner } from "@/components/content-loading-spinner";

export const metadata: Metadata = {
  title: "Riwayat",
};

interface RiwayatSearchParams {
  year?: string;
  month?: string;
  type?: string;
  wallet?: string;
  category?: string;
  q?: string;
  limit?: string;
}

function parseTransactionTypeFilter(raw?: string): "ALL" | TransactionType {
  if (
    raw === TransactionType.INCOME ||
    raw === TransactionType.EXPENSE ||
    raw === TransactionType.TRANSFER
  ) {
    return raw;
  }
  return "ALL";
}

async function HistoryContent({
  userId,
  year,
  month,
  typeFilter,
  walletId,
  categoryId,
  search,
  limit,
}: {
  userId: string;
  year: number;
  month: number;
  typeFilter: "ALL" | TransactionType;
  walletId: string;
  categoryId: string;
  search: string;
  limit?: number;
}) {
  const data = await getHistoryPageData(userId, {
    year,
    month,
    type: typeFilter,
    walletId: walletId || undefined,
    categoryId: categoryId || undefined,
    search: search || undefined,
    limit,
  });

  return (
    <HistoryView
      data={data}
      initialFilters={{
        type: typeFilter,
        walletId,
        categoryId,
        search,
      }}
    />
  );
}

async function AuthenticatedHistory({
  searchParams,
}: {
  searchParams: Promise<RiwayatSearchParams>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const [sp, formOptions]: [RiwayatSearchParams, TransactionFormOptions] =
    await Promise.all([
      searchParams,
      getTransactionFormOptions(session.user.id),
    ]);

  const nowJakarta = getJakartaYearMonth();
  const parsedYear = sp.year ? Number.parseInt(sp.year, 10) : NaN;
  const parsedMonth = sp.month ? Number.parseInt(sp.month, 10) : NaN;
  const parsedLimit = sp.limit ? Number.parseInt(sp.limit, 10) : NaN;

  const year =
    Number.isFinite(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100
      ? parsedYear
      : nowJakarta.year;
  const month =
    Number.isFinite(parsedMonth) && parsedMonth >= 1 && parsedMonth <= 12
      ? parsedMonth
      : nowJakarta.month;
  const typeFilter = parseTransactionTypeFilter(sp.type);
  const walletId = sp.wallet ?? "";
  const categoryId = sp.category ?? "";
  const search = sp.q ?? "";
  const limit = Number.isFinite(parsedLimit) ? parsedLimit : undefined;

  const periodLabel = formatJakartaMonthYear(year, month);
  const suspenseKey = `${year}-${month}-${typeFilter}-${walletId}-${categoryId}-${search}-${limit ?? 30}`;

  return (
    <AppShell
      user={{
        id: session.user.id,
        name: session.user.name ?? null,
        email: session.user.email ?? null,
        image: session.user.image ?? null,
      }}
      pageTitle="Riwayat"
      periodLabel={periodLabel}
      formOptions={formOptions}
    >
      <Suspense
        key={suspenseKey}
        fallback={<ContentLoadingSpinner label="Memuat riwayat transaksi..." />}
      >
        <HistoryContent
          userId={session.user.id}
          year={year}
          month={month}
          typeFilter={typeFilter}
          walletId={walletId}
          categoryId={categoryId}
          search={search}
          limit={limit}
        />
      </Suspense>
    </AppShell>
  );
}

export default function RiwayatPage({
  searchParams,
}: {
  searchParams: Promise<RiwayatSearchParams>;
}) {
  return (
    <Suspense fallback={<HistorySkeleton />}>
      <AuthenticatedHistory searchParams={searchParams} />
    </Suspense>
  );
}
