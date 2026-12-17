export default function ParkingDetailLoading() {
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

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
        <div className="h-10 w-44 animate-pulse rounded-full bg-white shadow-sm ring-1 ring-zinc-200" />

        <div className="mt-5 grid grid-cols-1 gap-7 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-sm">
              <div className="h-56 w-full animate-pulse bg-zinc-200/70 sm:h-68" />
              <div className="space-y-4 p-6 sm:p-7">
                <div className="h-8 w-2/3 animate-pulse rounded-xl bg-zinc-200" />
                <div className="h-5 w-1/2 animate-pulse rounded-lg bg-zinc-100" />
                <div className="flex flex-wrap gap-2 pt-2">
                  <div className="h-7 w-28 animate-pulse rounded-full bg-zinc-100" />
                  <div className="h-7 w-28 animate-pulse rounded-full bg-zinc-100" />
                  <div className="h-7 w-24 animate-pulse rounded-full bg-zinc-100" />
                </div>
                <div className="h-24 w-full animate-pulse rounded-2xl bg-zinc-100" />
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="h-[520px] w-full animate-pulse rounded-3xl border border-zinc-200 bg-white shadow-sm" />
          </div>
        </div>
      </main>
    </div>
  );
}
