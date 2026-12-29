import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getReportData } from "@/lib/reports";
import {
  getTransactionFormOptions,
  type SelectWalletOption,
} from "@/lib/transactions";
import { AppShell } from "@/components/app-shell";
import { ReportsView } from "@/components/reports-view";
import { ReportsSkeleton } from "@/components/reports-skeleton";
import { ContentLoadingSpinner } from "@/components/content-loading-spinner";

export const metadata: Metadata = {
  title: "Laporan",
};

interface LaporanSearchParams {
  preset?: string;
  from?: string;
  to?: string;
  wallet?: string;
}

async function ReportsContent({
  userId,
  preset,
  from,
  to,
  walletId,
  wallets,
}: {
  userId: string;
  preset?: string;
  from?: string;
  to?: string;
  walletId?: string;
  wallets: SelectWalletOption[];
}) {
  const report = await getReportData(userId, {
    preset,
    from,
    to,
    walletId,
  });

  return <ReportsView data={report} wallets={wallets} />;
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

  const [sp, formOptions] = await Promise.all([
    searchParams,
    getTransactionFormOptions(session.user.id),
  ]);

  const suspenseKey = `${sp.preset ?? "6m"}-${sp.from ?? ""}-${sp.to ?? ""}-${sp.wallet ?? ""}`;

  return (
    <AppShell
      user={{
        id: session.user.id,
        name: session.user.name ?? null,
        email: session.user.email ?? null,
        image: session.user.image ?? null,
      }}
      pageTitle="Laporan"
      formOptions={formOptions}
    >
      <Suspense
        key={suspenseKey}
        fallback={<ContentLoadingSpinner label="Menyiapkan laporan..." />}
      >
        <ReportsContent
          userId={session.user.id}
          preset={sp.preset}
          from={sp.from}
          to={sp.to}
          walletId={sp.wallet}
          wallets={formOptions.wallets}
        />
      </Suspense>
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
