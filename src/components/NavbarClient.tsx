"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { CalendarCheck, LogOut, MapPin, Menu, ShieldCheck, User, X } from "lucide-react";

interface NavbarUser {
  id: string;
  name: string;
  email: string;
  role: "DRIVER" | "ADMIN";
}

export function NavbarClient({ user }: { user: NavbarUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setMenuOpen(false);
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const linkClass = (href: string) =>
    `inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3.5 py-2 text-base font-medium transition-colors ${
      pathname === href || (href !== "/" && pathname.startsWith(href))
        ? "bg-teal-50 text-teal-800 font-semibold"
        : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
    }`;

  return (
    <>
      <nav className="hidden md:flex items-center gap-2" aria-label="Main navigation">
        <Link href="/explore" className={linkClass("/explore")}>
          <MapPin className="h-4 w-4" />
          <span>Find Parking</span>
        </Link>

        {user && (
          <Link href="/bookings" className={linkClass("/bookings")}>
            <CalendarCheck className="h-4 w-4" />
            <span>My Bookings</span>
          </Link>
        )}

        {user?.role === "ADMIN" && (
          <Link href="/admin" className={linkClass("/admin")}>
            <ShieldCheck className="h-4 w-4" />
            <span>Admin Dashboard</span>
          </Link>
        )}
      </nav>

      <div className="hidden md:flex items-center gap-3">
        {user ? (
          <>
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
              <User className="h-4 w-4 text-teal-700" />
              <span className="font-medium text-slate-900">{user.name}</span>
              {user.role === "ADMIN" && (
                <span className="rounded bg-teal-700 px-1.5 py-0.5 text-xs font-semibold text-white">
                  Admin
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-base font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>{loggingOut ? "Signing out..." : "Log out"}</span>
            </button>
          </>
        ) : (
          <>
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-base font-medium text-slate-800 hover:bg-slate-50"
            >
              Log in
            </Link>
            <Link
              href="/register"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-teal-700 px-4 py-2 text-base font-semibold text-white hover:bg-teal-800"
            >
              Sign up
            </Link>
          </>
        )}
      </div>

      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        className="md:hidden inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-base font-medium text-slate-800"
        aria-expanded={menuOpen}
        aria-label="Toggle navigation menu"
      >
        {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        <span>Menu</span>
      </button>

      {menuOpen && (
        <div className="md:hidden absolute left-0 right-0 top-full border-b border-slate-200 bg-white p-4 shadow-lg">
          <div className="flex flex-col gap-2">
            <Link
              href="/explore"
              onClick={() => setMenuOpen(false)}
              className={linkClass("/explore")}
            >
              <MapPin className="h-4 w-4" />
              <span>Find Parking</span>
            </Link>
            {user && (
              <Link
                href="/bookings"
                onClick={() => setMenuOpen(false)}
                className={linkClass("/bookings")}
              >
                <CalendarCheck className="h-4 w-4" />
                <span>My Bookings</span>
              </Link>
            )}
            {user?.role === "ADMIN" && (
              <Link
                href="/admin"
                onClick={() => setMenuOpen(false)}
                className={linkClass("/admin")}
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Admin Dashboard</span>
              </Link>
            )}
            <hr className="my-2 border-slate-200" />
            {user ? (
              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-sm font-medium text-slate-700">
                  Signed in as <strong className="text-slate-900">{user.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-base font-medium text-slate-800"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Log out</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-300 px-4 py-2 text-base font-medium text-slate-800"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-teal-700 px-4 py-2 text-base font-semibold text-white"
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
