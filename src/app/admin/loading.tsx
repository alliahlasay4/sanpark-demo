export default function AdminLoading() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F7] text-[#0B0B0D]">
      <header className="h-[65px] border-b border-white/10 bg-[#0B0B0D]">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="h-9 w-32 animate-pulse rounded-xl bg-white/10" />
          <div className="hidden gap-3 sm:flex">
            <div className="h-9 w-24 animate-pulse rounded-full bg-white/10" />
            <div className="h-9 w-28 animate-pulse rounded-full bg-white/10" />
          </div>
        </div>
      </header>

      <main className="flex-1">
        <div className="bg-[#0B0B0D] px-4 py-8 sm:px-6">
          <div className="mx-auto max-w-7xl space-y-3">
            <div className="h-6 w-36 animate-pulse rounded-full bg-white/10" />
            <div className="h-8 w-80 max-w-full animate-pulse rounded-xl bg-white/15" />
            <div className="h-4 w-96 max-w-full animate-pulse rounded-lg bg-white/10" />
          </div>
        </div>

        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-28 animate-pulse rounded-3xl border border-zinc-200 bg-white shadow-sm"
              />
            ))}
          </div>
          <div className="mt-6 h-96 w-full animate-pulse rounded-3xl border border-zinc-200 bg-white shadow-sm" />
        </div>
      </main>
    </div>
  );
}
