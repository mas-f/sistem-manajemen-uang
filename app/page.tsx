import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getDashboardData } from "@/lib/dashboard";
import { getTransactionFormOptions } from "@/lib/transactions";
import { AppShell } from "@/components/app-shell";
import { DashboardView } from "@/components/dashboard-view";
import { DashboardSkeleton } from "@/components/dashboard-skeleton";

async function AuthenticatedDashboard() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const [data, formOptions] = await Promise.all([
    getDashboardData(session.user.id),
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
      pageTitle="Beranda"
      periodLabel={data.periodLabel}
      formOptions={formOptions}
    >
      <DashboardView data={data} formOptions={formOptions} />
    </AppShell>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <AuthenticatedDashboard />
    </Suspense>
  );
}
