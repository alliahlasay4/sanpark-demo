import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { NavbarClient } from "./NavbarClient";

export async function Navbar() {
  const user = await getSessionUser();

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700 rounded-lg"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-lg font-bold text-white shadow-sm">
            P
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-lg font-bold tracking-tight text-slate-900">
              SanPark
            </span>
            <span className="text-xs font-medium text-slate-500">
              San Juan City Parking
            </span>
          </span>
        </Link>

        <NavbarClient
          user={
            user
              ? {
                  id: user.id,
                  name: user.name,
                  email: user.email,
                  role: user.role,
                }
              : null
          }
        />
      </div>
    </header>
  );
}
