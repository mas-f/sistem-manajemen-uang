import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getRecurringRulesOverview } from "@/lib/recurring";
import { getTransactionFormOptions } from "@/lib/transactions";
import { AppShell } from "@/components/app-shell";
import { RecurringView } from "@/components/recurring-view";
import { RecurringSkeleton } from "@/components/recurring-skeleton";

export const metadata: Metadata = {
  title: "Transaksi Berulang",
};

async function AuthenticatedRecurring() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const [overview, formOptions] = await Promise.all([
    getRecurringRulesOverview(session.user.id),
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
      pageTitle="Berulang"
      periodLabel={`${overview.activeCount} aktif`}
      formOptions={formOptions}
    >
      <RecurringView overview={overview} options={formOptions} />
    </AppShell>
  );
}

export default function BerulangPage() {
  return (
    <Suspense fallback={<RecurringSkeleton />}>
      <AuthenticatedRecurring />
    </Suspense>
  );
}
