import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TransactionType } from "@/app/generated/prisma/enums";
import { auth } from "@/auth";
import { getHistoryPageData } from "@/lib/transactions";
import { AppShell } from "@/components/app-shell";
import { HistoryView } from "@/components/history-view";
import { HistorySkeleton } from "@/components/history-skeleton";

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

function parseTransactionTypeFilter(
  raw?: string
): "ALL" | TransactionType {
  if (
    raw === TransactionType.INCOME ||
    raw === TransactionType.EXPENSE ||
    raw === TransactionType.TRANSFER
  ) {
    return raw;
  }
  return "ALL";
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

  const sp = await searchParams;
  const parsedYear = sp.year ? Number.parseInt(sp.year, 10) : undefined;
  const parsedMonth = sp.month ? Number.parseInt(sp.month, 10) : undefined;
  const parsedLimit = sp.limit ? Number.parseInt(sp.limit, 10) : undefined;
  const typeFilter = parseTransactionTypeFilter(sp.type);
  const walletId = sp.wallet ?? "";
  const categoryId = sp.category ?? "";
  const search = sp.q ?? "";

  const data = await getHistoryPageData(session.user.id, {
    year: Number.isFinite(parsedYear) ? parsedYear : undefined,
    month: Number.isFinite(parsedMonth) ? parsedMonth : undefined,
    type: typeFilter,
    walletId: walletId || undefined,
    categoryId: categoryId || undefined,
    search: search || undefined,
    limit: Number.isFinite(parsedLimit) ? parsedLimit : undefined,
  });

  return (
    <AppShell
      user={{
        id: session.user.id,
        name: session.user.name ?? null,
        email: session.user.email ?? null,
        image: session.user.image ?? null,
      }}
      pageTitle="Riwayat"
      periodLabel={data.periodLabel}
      formOptions={data.formOptions}
    >
      <HistoryView
        data={data}
        initialFilters={{
          type: typeFilter,
          walletId,
          categoryId,
          search,
        }}
      />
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
