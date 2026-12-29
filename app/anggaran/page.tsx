import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getMonthlyBudgetsData } from "@/lib/budgets";
import { getTransactionFormOptions } from "@/lib/transactions";
import { formatJakartaMonthYear, getJakartaYearMonth } from "@/lib/date";
import { AppShell } from "@/components/app-shell";
import { BudgetsView } from "@/components/budgets-view";
import { BudgetsSkeleton } from "@/components/budgets-skeleton";
import { ContentLoadingSpinner } from "@/components/content-loading-spinner";

export const metadata: Metadata = {
  title: "Anggaran",
};

interface BudgetSearchParams {
  year?: string;
  month?: string;
}

async function BudgetsContent({
  userId,
  year,
  month,
}: {
  userId: string;
  year: number;
  month: number;
}) {
  const data = await getMonthlyBudgetsData(userId, { year, month });
  return <BudgetsView data={data} />;
}

async function AuthenticatedBudgets({
  searchParams,
}: {
  searchParams: Promise<BudgetSearchParams>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const [sp, formOptions] = await Promise.all([
    searchParams,
    getTransactionFormOptions(session.user.id),
  ]);

  const nowJakarta = getJakartaYearMonth();
  const parsedYear = sp.year ? Number.parseInt(sp.year, 10) : NaN;
  const parsedMonth = sp.month ? Number.parseInt(sp.month, 10) : NaN;

  const year =
    Number.isFinite(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100
      ? parsedYear
      : nowJakarta.year;
  const month =
    Number.isFinite(parsedMonth) && parsedMonth >= 1 && parsedMonth <= 12
      ? parsedMonth
      : nowJakarta.month;

  const periodLabel = formatJakartaMonthYear(year, month);

  return (
    <AppShell
      user={{
        id: session.user.id,
        name: session.user.name ?? null,
        email: session.user.email ?? null,
        image: session.user.image ?? null,
      }}
      pageTitle="Anggaran"
      periodLabel={periodLabel}
      formOptions={formOptions}
    >
      <Suspense
        key={`${year}-${month}`}
        fallback={<ContentLoadingSpinner label="Memuat data anggaran..." />}
      >
        <BudgetsContent userId={session.user.id} year={year} month={month} />
      </Suspense>
    </AppShell>
  );
}

export default function AnggaranPage({
  searchParams,
}: {
  searchParams: Promise<BudgetSearchParams>;
}) {
  return (
    <Suspense fallback={<BudgetsSkeleton />}>
      <AuthenticatedBudgets searchParams={searchParams} />
    </Suspense>
  );
}
