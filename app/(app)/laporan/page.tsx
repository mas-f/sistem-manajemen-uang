import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getReportData } from "@/lib/reports";
import { getTransactionFormOptions } from "@/lib/transactions";
import { ReportsView } from "@/components/reports-view";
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
}: {
  userId: string;
  preset?: string;
  from?: string;
  to?: string;
  walletId?: string;
}) {
  const [report, formOptions] = await Promise.all([
    getReportData(userId, { preset, from, to, walletId }),
    getTransactionFormOptions(userId),
  ]);

  return <ReportsView data={report} wallets={formOptions.wallets} />;
}

async function ReportsPageInner({
  searchParams,
}: {
  searchParams: Promise<LaporanSearchParams>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const sp = await searchParams;
  const suspenseKey = `${sp.preset ?? "6m"}-${sp.from ?? ""}-${sp.to ?? ""}-${sp.wallet ?? ""}`;

  return (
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
      />
    </Suspense>
  );
}

export default function LaporanPage({
  searchParams,
}: {
  searchParams: Promise<LaporanSearchParams>;
}) {
  return (
    <Suspense
      fallback={<ContentLoadingSpinner label="Menyiapkan laporan..." />}
    >
      <ReportsPageInner searchParams={searchParams} />
    </Suspense>
  );
}
