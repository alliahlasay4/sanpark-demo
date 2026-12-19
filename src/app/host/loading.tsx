export default function HostLoading() {
  return (
    <div className="min-h-screen bg-[#F5F5F7]">
      <div className="h-32 animate-pulse bg-[#0B0B0D]" />
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-3xl bg-white" />
          ))}
        </div>
        <div className="h-96 animate-pulse rounded-3xl bg-white" />
      </div>
    </div>
  );
}
