import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getCategoriesOverview } from "@/lib/categories";
import { getTransactionFormOptions } from "@/lib/transactions";
import { AppShell } from "@/components/app-shell";
import { CategoriesView } from "@/components/categories-view";
import { CategoriesSkeleton } from "@/components/categories-skeleton";

export const metadata: Metadata = {
  title: "Kategori",
};

async function AuthenticatedCategories() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const [overview, formOptions] = await Promise.all([
    getCategoriesOverview(session.user.id),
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
      pageTitle="Kategori"
      periodLabel={`${overview.activeCount} aktif`}
      formOptions={formOptions}
    >
      <CategoriesView overview={overview} />
    </AppShell>
  );
}

export default function CategoriesPage() {
  return (
    <Suspense fallback={<CategoriesSkeleton />}>
      <AuthenticatedCategories />
    </Suspense>
  );
}
