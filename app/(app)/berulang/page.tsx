import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getRecurringRulesOverview } from "@/lib/recurring";
import { getTransactionFormOptions } from "@/lib/transactions";
import { RecurringView } from "@/components/recurring-view";
import { ContentLoadingSpinner } from "@/components/content-loading-spinner";

export const metadata: Metadata = {
  title: "Transaksi Berulang",
};

async function RecurringContent() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const [overview, formOptions] = await Promise.all([
    getRecurringRulesOverview(session.user.id),
    getTransactionFormOptions(session.user.id),
  ]);

  return <RecurringView overview={overview} options={formOptions} />;
}

export default function BerulangPage() {
  return (
    <Suspense
      fallback={<ContentLoadingSpinner label="Memuat jadwal berulang..." />}
    >
      <RecurringContent />
    </Suspense>
  );
}
