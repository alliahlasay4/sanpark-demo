export default function HomeLoading() {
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

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        <div className="h-64 w-full animate-pulse rounded-3xl bg-zinc-200/80" />

        <div className="mt-8 grid grid-cols-2 gap-4 sm:max-w-md">
          <div className="h-32 animate-pulse rounded-2xl bg-white shadow-sm ring-1 ring-zinc-200" />
          <div className="h-32 animate-pulse rounded-2xl bg-white shadow-sm ring-1 ring-zinc-200" />
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-sm"
            >
              <div className="h-44 w-full animate-pulse bg-zinc-200/70" />
              <div className="space-y-3 p-5">
                <div className="h-5 w-3/4 animate-pulse rounded-lg bg-zinc-200" />
                <div className="h-4 w-1/2 animate-pulse rounded-lg bg-zinc-100" />
                <div className="h-10 w-full animate-pulse rounded-2xl bg-zinc-100" />
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
