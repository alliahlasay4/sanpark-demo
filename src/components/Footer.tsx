import Link from "next/link";

export function Footer() {
  return (
    <footer className="no-print mt-auto border-t border-white/10 bg-[#0B0B0D] pb-24 text-zinc-400 md:pb-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-8 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FE181A] font-display text-sm font-extrabold text-white">
              P
            </span>
            <p className="font-display text-base font-bold text-white">
              San<span className="text-[#FE181A]">Park</span>
            </p>
          </div>
          <p className="mt-2 max-w-md text-zinc-400">
            Partner parking reservations across the Philippines with instant digital QR gate passes.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-medium text-zinc-300">
          <Link href="/explore" className="transition hover:text-[#FE181A]">
            Find Parking
          </Link>
          <Link href="/bookings" className="transition hover:text-[#FE181A]">
            My Bookings
          </Link>
          <Link href="/login" className="transition hover:text-[#FE181A]">
            Sign In / Demo Accounts
          </Link>
          <Link href="/admin" className="transition hover:text-[#FE181A]">
            Establishment Admin
          </Link>
        </div>
      </div>
    </footer>
  );
}
