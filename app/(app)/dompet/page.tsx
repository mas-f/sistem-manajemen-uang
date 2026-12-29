import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getWalletsWithBalances } from "@/lib/wallets";
import { WalletsView } from "@/components/wallets-view";
import { ContentLoadingSpinner } from "@/components/content-loading-spinner";

export const metadata: Metadata = {
  title: "Dompet",
};

async function WalletsContent() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const overview = await getWalletsWithBalances(session.user.id, {
    includeArchived: true,
  });

  return <WalletsView overview={overview} />;
}

export default function WalletsPage() {
  return (
    <Suspense fallback={<ContentLoadingSpinner label="Memuat daftar dompet..." />}>
      <WalletsContent />
    </Suspense>
  );
}
