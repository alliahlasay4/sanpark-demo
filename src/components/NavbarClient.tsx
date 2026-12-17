"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { CalendarCheck, LogOut, MapPin, ShieldCheck, User } from "lucide-react";

interface NavbarUser {
  id: string;
  name: string;
  email: string;
  role: "DRIVER" | "ADMIN";
}

export function NavbarClient({ user }: { user: NavbarUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const linkClass = (href: string) => {
    const active = pathname === href || (href !== "/" && pathname.startsWith(href));
    return `inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
      active
        ? "bg-white/12 text-white border border-white/15"
        : "text-zinc-300 hover:bg-white/8 hover:text-white"
    }`;
  };

  return (
    <>
      <nav className="hidden md:flex items-center gap-1.5" aria-label="Main navigation">
        <Link href="/explore" className={linkClass("/explore")}>
          <MapPin className="h-4 w-4 text-[#FE181A]" />
          <span>Find Parking</span>
        </Link>

        {user && (
          <Link href="/bookings" className={linkClass("/bookings")}>
            <CalendarCheck className="h-4 w-4 text-[#FE181A]" />
            <span>My Bookings</span>
          </Link>
        )}

        {user?.role === "ADMIN" && (
          <Link href="/admin" className={linkClass("/admin")}>
            <ShieldCheck className="h-4 w-4 text-[#FE181A]" />
            <span>Admin Dashboard</span>
          </Link>
        )}
      </nav>

      <div className="hidden md:flex items-center gap-2.5">
        {user ? (
          <>
            <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-sm text-zinc-200">
              <User className="h-4 w-4 text-[#FE181A]" />
              <span className="font-semibold text-white">{user.name}</span>
              {user.role === "ADMIN" && (
                <span className="rounded-full bg-[#FE181A] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                  Admin
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-transparent px-4 py-1.5 text-sm font-semibold text-zinc-200 transition hover:border-white/40 hover:bg-white/8 hover:text-white disabled:opacity-60"
            >
              <LogOut className="h-4 w-4" />
              <span>{loggingOut ? "Signing out..." : "Log out"}</span>
            </button>
          </>
        ) : (
          <>
            <Link
              href="/login"
              className="inline-flex min-h-[40px] items-center rounded-full border border-white/20 px-4 py-1.5 text-sm font-semibold text-white transition hover:border-white/40 hover:bg-white/8"
            >
              Log in
            </Link>
            <Link
              href="/register"
              className="inline-flex min-h-[40px] items-center rounded-full bg-[#FE181A] px-5 py-1.5 text-sm font-bold text-white shadow-[0_4px_14px_rgba(254,24,26,0.35)] transition hover:bg-[#D91012]"
            >
              Sign up
            </Link>
          </>
        )}
      </div>

      {/* Compact mobile top-right pill (primary navigation is handled by MobileBottomNav) */}
      <div className="flex md:hidden items-center gap-2">
        {user ? (
          user.role === "ADMIN" ? (
            <Link
              href="/admin"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#FE181A] px-3 py-1 text-xs font-bold text-white"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Admin</span>
            </Link>
          ) : (
            <Link
              href="/bookings"
              className="inline-flex h-9 items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3 text-xs font-semibold text-white"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#FE181A] text-[11px] font-bold text-white">
                {user.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="max-w-[90px] truncate">{user.name.split(" ")[0]}</span>
            </Link>
          )
        ) : (
          <Link
            href="/login"
            className="inline-flex min-h-[36px] items-center rounded-full bg-[#FE181A] px-3.5 py-1 text-xs font-bold text-white"
          >
            Log in
          </Link>
        )}
      </div>
    </>
  );
}
