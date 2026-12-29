import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getDashboardData } from "@/lib/dashboard";
import { getTransactionFormOptions } from "@/lib/transactions";
import { DashboardView } from "@/components/dashboard-view";
import { ContentLoadingSpinner } from "@/components/content-loading-spinner";

async function DashboardContent() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const [data, formOptions] = await Promise.all([
    getDashboardData(session.user.id),
    getTransactionFormOptions(session.user.id),
  ]);

  return <DashboardView data={data} formOptions={formOptions} />;
}

export default function HomePage() {
  return (
    <Suspense fallback={<ContentLoadingSpinner label="Memuat beranda..." />}>
      <DashboardContent />
    </Suspense>
  );
}
