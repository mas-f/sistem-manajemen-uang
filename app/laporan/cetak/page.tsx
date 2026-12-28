import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getReportData } from "@/lib/reports";
import { formatJakartaDate } from "@/lib/date";
import { PrintReportView } from "@/components/print-report-view";

export const metadata: Metadata = {
  title: "Cetak Laporan",
};

interface PrintSearchParams {
  preset?: string;
  from?: string;
  to?: string;
  wallet?: string;
}

async function AuthenticatedPrintReport({
  searchParams,
}: {
  searchParams: Promise<PrintSearchParams>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const sp = await searchParams;

  const data = await getReportData(session.user.id, {
    preset: sp.preset,
    from: sp.from,
    to: sp.to,
    walletId: sp.wallet,
  });

  const backParams = new URLSearchParams();
  if (sp.preset) backParams.set("preset", sp.preset);
  if (sp.from) backParams.set("from", sp.from);
  if (sp.to) backParams.set("to", sp.to);
  if (sp.wallet) backParams.set("wallet", sp.wallet);
  const backQs = backParams.toString();

  return (
    <PrintReportView
      data={data}
      userName={session.user.name ?? "Pengguna ARUS"}
      userEmail={session.user.email ?? null}
      printedAtLabel={formatJakartaDate(new Date())}
      backHref={backQs ? `/laporan?${backQs}` : "/laporan"}
    />
  );
}

export default function CetakLaporanPage({
  searchParams,
}: {
  searchParams: Promise<PrintSearchParams>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-slate-50 text-xs text-slate-500">
          Menyiapkan lembar laporan...
        </div>
      }
    >
      <AuthenticatedPrintReport searchParams={searchParams} />
    </Suspense>
  );
}
