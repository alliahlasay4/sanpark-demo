"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Banknote, Building2, CalendarCheck, ChevronDown, Home, LayoutDashboard, LogOut, MapPin, QrCode, Scale, Settings, ShieldCheck, User, Users, Wallet } from "lucide-react";
import { formatPeso } from "@/lib/format";
import { clearOfflinePasses } from "@/lib/offline-passes";

interface NavbarUser {
  id: string;
  name: string;
  email: string;
  role: "DRIVER" | "HOST" | "ADMIN";
  walletBalance: number;
  hostBalance: number;
}

export function NavbarClient({
  user,
  adminPendingCounts = null,
}: {
  user: NavbarUser | null;
  adminPendingCounts?: { approvals: number; payouts: number } | null;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const tab = searchParams.get("tab");
  const isHostDashboard =
    pathname === "/host" &&
    tab !== "gate" &&
    tab !== "lots" &&
    tab !== "earnings";
  const isHostGate = pathname === "/host" && tab === "gate";
  const isHostLots = pathname === "/host" && tab === "lots";
  const isHostEarnings = pathname === "/host" && tab === "earnings";

  const isAdminDashboard =
    pathname === "/admin" &&
    tab !== "approvals" &&
    tab !== "disputes" &&
    tab !== "payouts" &&
    tab !== "users";
  const isAdminApprovals = pathname === "/admin" && tab === "approvals";
  const isAdminDisputes = pathname === "/admin" && tab === "disputes";
  const isAdminPayouts = pathname === "/admin" && tab === "payouts";
  const isAdminUsers = pathname === "/admin" && tab === "users";

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      clearOfflinePasses();
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const navLinkClass = (active: boolean) => {
    return `inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
      active
        ? "bg-white/12 text-white border border-white/15"
        : "text-zinc-300 hover:bg-white/8 hover:text-white"
    }`;
  };

  const linkClass = (href: string) =>
    navLinkClass(pathname === href || (href !== "/" && pathname.startsWith(href)));

  return (
    <>
      <nav className="hidden md:flex items-center gap-1.5" aria-label="Main navigation">
        {user?.role === "HOST" ? (
          <>
            <Link href="/host" className={navLinkClass(isHostDashboard)}>
              <LayoutDashboard className="h-4 w-4 text-[#FE181A]" />
              <span>Dashboard</span>
            </Link>

            <Link href="/host?tab=gate" className={navLinkClass(isHostGate)}>
              <QrCode className="h-4 w-4 text-[#FE181A]" />
              <span>Gate &amp; Bookings</span>
            </Link>

            <Link href="/host?tab=lots" className={navLinkClass(isHostLots)}>
              <Building2 className="h-4 w-4 text-[#FE181A]" />
              <span>My Parking Lots</span>
            </Link>

            <Link href="/host?tab=earnings" className={navLinkClass(isHostEarnings)}>
              <Wallet className="h-4 w-4 text-[#FE181A]" />
              <span>Earnings &amp; Payouts</span>
            </Link>
          </>
        ) : user?.role === "ADMIN" ? (
          <>
            <Link href="/admin" className={navLinkClass(isAdminDashboard)}>
              <LayoutDashboard className="h-4 w-4 text-[#FE181A]" />
              <span>Dashboard</span>
            </Link>

            <Link href="/admin?tab=approvals" className={navLinkClass(isAdminApprovals)}>
              <ShieldCheck className="h-4 w-4 text-[#FE181A]" />
              <span>Approvals</span>
              {(adminPendingCounts?.approvals ?? 0) > 0 && (
                <span className="rounded-full bg-[#FE181A] px-2 py-0.5 text-[10px] font-bold leading-none text-white">
                  {adminPendingCounts?.approvals}
                </span>
              )}
            </Link>

            <Link href="/admin?tab=disputes" className={navLinkClass(isAdminDisputes)}>
              <Scale className="h-4 w-4 text-[#FE181A]" />
              <span>Disputes</span>
            </Link>

            <Link href="/admin?tab=payouts" className={navLinkClass(isAdminPayouts)}>
              <Banknote className="h-4 w-4 text-[#FE181A]" />
              <span>Payouts</span>
              {(adminPendingCounts?.payouts ?? 0) > 0 && (
                <span className="rounded-full bg-[#FE181A] px-2 py-0.5 text-[10px] font-bold leading-none text-white">
                  {adminPendingCounts?.payouts}
                </span>
              )}
            </Link>

            <Link href="/admin?tab=users" className={navLinkClass(isAdminUsers)}>
              <Users className="h-4 w-4 text-[#FE181A]" />
              <span>Users</span>
            </Link>
          </>
        ) : (
          <>
            <Link href="/" className={linkClass("/")}>
              <Home className="h-4 w-4 text-[#FE181A]" />
              <span>Home</span>
            </Link>

            <Link href="/explore" className={linkClass("/explore")}>
              <MapPin className="h-4 w-4 text-[#FE181A]" />
              <span>Find Parking</span>
            </Link>

            {user?.role === "DRIVER" && (
              <Link href="/bookings" className={linkClass("/bookings")}>
                <CalendarCheck className="h-4 w-4 text-[#FE181A]" />
                <span>My Bookings</span>
              </Link>
            )}
          </>
        )}
      </nav>

      <div className="hidden md:flex items-center gap-2.5">
        {user ? (
          <>
            {user.role === "DRIVER" && (
              <Link
                href="/wallet"
                className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3 py-1.5 font-mono text-xs font-bold text-white transition hover:border-[#FE181A] hover:bg-white/14"
                title="SanPark Wallet"
              >
                <Wallet className="h-3.5 w-3.5 text-[#FE181A]" />
                <span>{formatPeso(user.walletBalance)}</span>
              </Link>
            )}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className="flex cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-sm text-zinc-200 transition hover:border-white/35 hover:bg-white/14"
              >
                <User className="h-4 w-4 text-[#FE181A]" />
                <span className="font-semibold text-white">{user.name}</span>
                {user.role === "HOST" && (
                  <span className="rounded-full bg-[#FE181A] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    Host
                  </span>
                )}
                {user.role === "ADMIN" && (
                  <span className="rounded-full bg-[#FE181A] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    Admin
                  </span>
                )}
                <ChevronDown
                  className={`h-3.5 w-3.5 text-zinc-400 transition-transform ${
                    menuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-52 overflow-hidden rounded-2xl border border-zinc-200 bg-white p-1.5 text-[#0B0B0D] shadow-xl"
                >
                  {user.role === "DRIVER" && (
                    <Link
                      href="/profile"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#0B0B0D] transition hover:bg-[#F5F5F7]"
                    >
                      <User className="h-4 w-4 text-[#FE181A]" />
                      <span>Profile &amp; Vehicles</span>
                    </Link>
                  )}
                  {(user.role === "HOST" || user.role === "ADMIN") && (
                    <Link
                      href="/explore"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#0B0B0D] transition hover:bg-[#F5F5F7]"
                    >
                      <MapPin className="h-4 w-4 text-[#FE181A]" />
                      <span>View Marketplace</span>
                    </Link>
                  )}
                  <Link
                    href="/settings"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#0B0B0D] transition hover:bg-[#F5F5F7]"
                  >
                    <Settings className="h-4 w-4 text-[#FE181A]" />
                    <span>Settings</span>
                  </Link>
                  <div className="my-1 border-t border-zinc-100" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      handleLogout();
                    }}
                    disabled={loggingOut}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-zinc-700 transition hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>{loggingOut ? "Signing out..." : "Log out"}</span>
                  </button>
                </div>
              )}
            </div>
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
          ) : user.role === "HOST" ? (
            <Link
              href="/host"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#FE181A] px-3 py-1 text-xs font-bold text-white"
            >
              <Building2 className="h-3.5 w-3.5" />
              <span>Host</span>
            </Link>
          ) : (
            <Link
              href="/profile"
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
