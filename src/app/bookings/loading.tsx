export default function BookingsLoading() {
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

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        <div className="h-8 w-52 animate-pulse rounded-xl bg-zinc-200" />
        <div className="mt-2 h-5 w-80 max-w-full animate-pulse rounded-lg bg-zinc-200/70" />

        <div className="mt-6 space-y-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-36 w-full animate-pulse rounded-3xl border border-zinc-200 bg-white shadow-sm"
            />
          ))}
        </div>
      </main>
    </div>
  );
}
