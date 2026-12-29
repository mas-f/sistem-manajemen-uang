import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getCategoriesOverview } from "@/lib/categories";
import { CategoriesView } from "@/components/categories-view";
import { ContentLoadingSpinner } from "@/components/content-loading-spinner";

export const metadata: Metadata = {
  title: "Kategori",
};

async function CategoriesContent() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const overview = await getCategoriesOverview(session.user.id);
  return <CategoriesView overview={overview} />;
}

export default function CategoriesPage() {
  return (
    <Suspense fallback={<ContentLoadingSpinner label="Memuat kategori..." />}>
      <CategoriesContent />
    </Suspense>
  );
}
