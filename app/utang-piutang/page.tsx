import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getDebtsOverview } from "@/lib/debts";
import { getTransactionFormOptions } from "@/lib/transactions";
import { AppShell } from "@/components/app-shell";
import { DebtsView } from "@/components/debts-view";
import { DebtsSkeleton } from "@/components/debts-skeleton";

export const metadata: Metadata = {
  title: "Utang & Piutang",
};

async function AuthenticatedDebts() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const [overview, formOptions] = await Promise.all([
    getDebtsOverview(session.user.id),
    getTransactionFormOptions(session.user.id),
  ]);

  const totalActive =
    overview.activePayableCount + overview.activeReceivableCount;

  return (
    <AppShell
      user={{
        id: session.user.id,
        name: session.user.name ?? null,
        email: session.user.email ?? null,
        image: session.user.image ?? null,
      }}
      pageTitle="Utang & Piutang"
      periodLabel={`${totalActive} aktif`}
      formOptions={formOptions}
    >
      <DebtsView overview={overview} wallets={formOptions.wallets} />
    </AppShell>
  );
}

export default function UtangPiutangPage() {
  return (
    <Suspense fallback={<DebtsSkeleton />}>
      <AuthenticatedDebts />
    </Suspense>
  );
}
