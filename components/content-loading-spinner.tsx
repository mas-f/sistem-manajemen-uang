import { Loader2 } from "lucide-react";

export function ContentLoadingSpinner({
  label = "Memuat data...",
}: {
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[320px] w-full flex-col items-center justify-center gap-3 rounded-lg border border-slate-200 bg-white px-6 py-12"
    >
      <Loader2
        className="size-6 animate-spin text-slate-700"
        strokeWidth={1.75}
      />
      <p className="text-xs font-medium text-slate-600">{label}</p>
    </div>
  );
}
