import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getReportData } from "@/lib/reports";
import { getTransactionFormOptions } from "@/lib/transactions";
import { AppShell } from "@/components/app-shell";
import { ReportsView } from "@/components/reports-view";
import { ReportsSkeleton } from "@/components/reports-skeleton";

export const metadata: Metadata = {
  title: "Laporan",
};

interface LaporanSearchParams {
  preset?: string;
  from?: string;
  to?: string;
  wallet?: string;
}

async function AuthenticatedReports({
  searchParams,
}: {
  searchParams: Promise<LaporanSearchParams>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const sp = await searchParams;

  const [report, formOptions] = await Promise.all([
    getReportData(session.user.id, {
      preset: sp.preset,
      from: sp.from,
      to: sp.to,
      walletId: sp.wallet,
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
      pageTitle="Laporan"
      periodLabel={report.periodLabel}
      formOptions={formOptions}
    >
      <ReportsView data={report} wallets={formOptions.wallets} />
    </AppShell>
  );
}

export default function LaporanPage({
  searchParams,
}: {
  searchParams: Promise<LaporanSearchParams>;
}) {
  return (
    <Suspense fallback={<ReportsSkeleton />}>
      <AuthenticatedReports searchParams={searchParams} />
    </Suspense>
  );
}
