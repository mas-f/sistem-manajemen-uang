export function DashboardSkeleton() {
  return (
    <div className="min-h-dvh bg-slate-50">
      {/* Desktop sidebar placeholder */}
      <div className="fixed inset-y-0 left-0 hidden w-60 border-r border-slate-200 bg-white p-4 md:block">
        <div className="h-6 w-36 animate-pulse rounded-md bg-slate-100" />
        <div className="mt-4 h-9 w-full animate-pulse rounded-md bg-slate-100" />
        <div className="mt-6 space-y-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="h-9 w-full animate-pulse rounded-md bg-slate-100"
            />
          ))}
        </div>
      </div>

      {/* Main area */}
      <div className="md:pl-60">
        <div className="w-full space-y-8 px-4 pt-5 pb-28 md:px-6 md:py-8 lg:px-10 lg:py-10">
          <div className="space-y-2">
            <div className="h-3.5 w-28 animate-pulse rounded-md bg-slate-100" />
            <div className="h-10 w-56 animate-pulse rounded-md bg-slate-100" />
          </div>

          <div className="grid grid-cols-1 gap-4 border-y border-slate-200 py-4 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <div className="h-3 w-28 animate-pulse rounded-md bg-slate-100" />
                <div className="h-6 w-36 animate-pulse rounded-md bg-slate-100" />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-8">
              <div className="h-4 w-32 animate-pulse rounded-md bg-slate-100" />
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <div
                      key={index}
                      className="h-11 w-full animate-pulse rounded-md bg-slate-100"
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-3 lg:col-span-4">
              <div className="h-4 w-20 animate-pulse rounded-md bg-slate-100" />
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="space-y-3">
                  {Array.from({ length: 3 }).map((_, index) => (
                    <div
                      key={index}
                      className="h-11 w-full animate-pulse rounded-md bg-slate-100"
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
