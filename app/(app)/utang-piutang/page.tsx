import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getDebtsOverview } from "@/lib/debts";
import { getTransactionFormOptions } from "@/lib/transactions";
import { DebtsView } from "@/components/debts-view";
import { ContentLoadingSpinner } from "@/components/content-loading-spinner";

export const metadata: Metadata = {
  title: "Utang & Piutang",
};

async function DebtsContent() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const [overview, formOptions] = await Promise.all([
    getDebtsOverview(session.user.id),
    getTransactionFormOptions(session.user.id),
  ]);

  return <DebtsView overview={overview} wallets={formOptions.wallets} />;
}

export default function UtangPiutangPage() {
  return (
    <Suspense
      fallback={<ContentLoadingSpinner label="Memuat utang & piutang..." />}
    >
      <DebtsContent />
    </Suspense>
  );
}
