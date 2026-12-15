import Link from "next/link";

export function Footer() {
  return (
    <footer className="no-print mt-auto border-t border-slate-200 bg-slate-50">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="font-semibold text-slate-900">SanPark Prototype</p>
          <p className="mt-1">
            Sample partner establishments shown are for prototype demonstration in San Juan City.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-5 font-medium text-slate-700">
          <Link href="/explore" className="hover:text-teal-700">
            Find Parking
          </Link>
          <Link href="/bookings" className="hover:text-teal-700">
            My Bookings
          </Link>
          <Link href="/login" className="hover:text-teal-700">
            Sign In / Demo Accounts
          </Link>
          <Link href="/admin" className="hover:text-teal-700">
            Establishment Admin
          </Link>
        </div>
      </div>
    </footer>
  );
}
