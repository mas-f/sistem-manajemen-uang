import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getMonthlyBudgetsData } from "@/lib/budgets";
import { getTransactionFormOptions } from "@/lib/transactions";
import { AppShell } from "@/components/app-shell";
import { BudgetsView } from "@/components/budgets-view";
import { BudgetsSkeleton } from "@/components/budgets-skeleton";

export const metadata: Metadata = {
  title: "Anggaran",
};

interface BudgetSearchParams {
  year?: string;
  month?: string;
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

  const sp = await searchParams;
  const parsedYear = sp.year ? Number.parseInt(sp.year, 10) : undefined;
  const parsedMonth = sp.month ? Number.parseInt(sp.month, 10) : undefined;

  const [data, formOptions] = await Promise.all([
    getMonthlyBudgetsData(session.user.id, {
      year: Number.isFinite(parsedYear) ? parsedYear : undefined,
      month: Number.isFinite(parsedMonth) ? parsedMonth : undefined,
    }),
    getTransactionFormOptions(session.user.id),
  ]);

  return (
    <AppShell
      user={{
        id: session.user.id,
        name: session.user.name ?? null,
        email: session.user.email ?? null,
        image: session.user.image ?? null,
      }}
      pageTitle="Anggaran"
      periodLabel={data.periodLabel}
      formOptions={formOptions}
    >
      <BudgetsView data={data} />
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
