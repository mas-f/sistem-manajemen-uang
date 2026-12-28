import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getWalletsWithBalances } from "@/lib/wallets";
import { getTransactionFormOptions } from "@/lib/transactions";
import { AppShell } from "@/components/app-shell";
import { WalletsView } from "@/components/wallets-view";
import { WalletsSkeleton } from "@/components/wallets-skeleton";

export const metadata: Metadata = {
  title: "Dompet",
};

async function AuthenticatedWallets() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const [overview, formOptions] = await Promise.all([
    getWalletsWithBalances(session.user.id, {
      includeArchived: true,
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
      pageTitle="Dompet"
      periodLabel={`${overview.wallets.length} aktif`}
      formOptions={formOptions}
    >
      <WalletsView overview={overview} />
    </AppShell>
  );
}

export default function WalletsPage() {
  return (
    <Suspense fallback={<WalletsSkeleton />}>
      <AuthenticatedWallets />
    </Suspense>
  );
}
