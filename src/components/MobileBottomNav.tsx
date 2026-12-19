"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Building2,
  ChevronsRight,
  Home,
  LogOut,
  Navigation,
  Settings,
  ShieldCheck,
  Ticket,
  User,
  Wallet,
  X,
} from "lucide-react";
import { formatPeso } from "@/lib/format";
import { clearOfflinePasses } from "@/lib/offline-passes";

interface MobileBottomNavProps {
  user: {
    id: string;
    name: string;
    email: string;
    role: "DRIVER" | "HOST" | "ADMIN";
    walletBalance: number;
  } | null;
}

export function MobileBottomNav({ user }: MobileBottomNavProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const isExplore = pathname === "/explore";
  const isMapView = isExplore && searchParams.get("view") === "map";
  const isHome = pathname === "/";
  const isPasses = pathname.startsWith("/bookings");
  const isAccountActive =
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/profile") ||
    pathname.startsWith("/settings") ||
    pathname.startsWith("/wallet") ||
    pathname.startsWith("/host") ||
    pathname.startsWith("/admin");

  // Safari fallback for declarative closedby="any" light dismiss
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        );
      };
      const onDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e)) {
          dialog.close();
        }
        pressedOutside = false;
      };
      dialog.addEventListener("pointerdown", onDown);
      dialog.addEventListener("pointerup", onUp);
      return () => {
        dialog.removeEventListener("pointerdown", onDown);
        dialog.removeEventListener("pointerup", onUp);
      };
    }
  }, []);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      clearOfflinePasses();
      await fetch("/api/auth/logout", { method: "POST" });
      dialogRef.current?.close();
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <>
      <nav
        aria-label="Mobile quick navigation"
        className="no-print md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200/90 bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(11,11,13,0.08)]"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center px-2">
          <Link
            href="/"
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              isHome ? "text-[#FE181A]" : "text-zinc-500 hover:text-[#0B0B0D]"
            }`}
          >
            <Home className="h-5 w-5" />
            <span>Home</span>
          </Link>

          <Link
            href="/bookings"
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              isPasses ? "text-[#FE181A]" : "text-zinc-500 hover:text-[#0B0B0D]"
            }`}
          >
            <Ticket className="h-5 w-5" />
            <span>Passes</span>
          </Link>

          <div className="flex justify-center">
            <Link
              href="/explore"
              aria-label="Find Parking"
              className={`-mt-6 flex h-14 w-14 items-center justify-center rounded-full text-white ring-4 ring-white transition active:scale-95 ${
                isExplore && !isMapView
                  ? "bg-[#D91012] shadow-[0_8px_24px_rgba(254,24,26,0.5)]"
                  : "bg-[#FE181A] shadow-[0_8px_20px_rgba(254,24,26,0.42)] hover:bg-[#D91012]"
              }`}
            >
              <ChevronsRight className="h-7 w-7 stroke-[2.4]" />
            </Link>
          </div>

          <Link
            href="/explore?view=map"
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              isMapView ? "text-[#FE181A]" : "text-zinc-500 hover:text-[#0B0B0D]"
            }`}
          >
            <Navigation className="h-5 w-5" />
            <span>Map</span>
          </Link>

          {user ? (
            <button
              type="button"
              onClick={() => dialogRef.current?.showModal()}
              className={`flex min-h-[44px] cursor-pointer flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                isAccountActive
                  ? "text-[#FE181A]"
                  : "text-zinc-500 hover:text-[#0B0B0D]"
              }`}
            >
              <User className="h-5 w-5" />
              <span>Account</span>
            </button>
          ) : (
            <Link
              href="/login"
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                isAccountActive
                  ? "text-[#FE181A]"
                  : "text-zinc-500 hover:text-[#0B0B0D]"
              }`}
            >
              <User className="h-5 w-5" />
              <span>Account</span>
            </Link>
          )}
        </div>
      </nav>

      {user && (
        <dialog
          ref={dialogRef}
          aria-labelledby="account-sheet-title"
          {...({ closedby: "any" } as Record<string, string>)}
          className="fixed inset-x-0 bottom-0 top-auto m-0 w-full max-w-none rounded-t-3xl bg-white p-6 pb-8 text-[#0B0B0D] shadow-2xl open:flex open:flex-col"
        >
          <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-zinc-200" />

          <div className="flex items-start justify-between gap-4 border-b border-zinc-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0B0B0D] text-lg font-bold text-white">
                {user.name.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1
                    id="account-sheet-title"
                    className="font-display text-lg font-bold text-[#0B0B0D]"
                  >
                    {user.name}
                  </h1>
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
                </div>
                <p className="text-sm text-zinc-500">{user.email}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Close account menu"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-zinc-200 text-zinc-600 hover:bg-zinc-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-4 flex flex-col gap-2.5">
            {user.role === "DRIVER" && (
              <>
                <Link
                  href="/wallet"
                  onClick={() => dialogRef.current?.close()}
                  className="flex min-h-[48px] items-center justify-between rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-4 py-3 text-base font-semibold text-[#0B0B0D] hover:border-[#FE181A]"
                >
                  <span className="flex items-center gap-3">
                    <Wallet className="h-5 w-5 text-[#FE181A]" />
                    <span>SanPark Wallet</span>
                  </span>
                  <span className="flex items-center gap-1.5 font-mono text-sm font-bold text-[#0B0B0D]">
                    {formatPeso(user.walletBalance)}
                    <ChevronsRight className="h-5 w-5 text-zinc-400" />
                  </span>
                </Link>

                <Link
                  href="/profile"
                  onClick={() => dialogRef.current?.close()}
                  className="flex min-h-[48px] items-center justify-between rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-4 py-3 text-base font-semibold text-[#0B0B0D] hover:border-[#FE181A]"
                >
                  <span className="flex items-center gap-3">
                    <User className="h-5 w-5 text-[#FE181A]" />
                    <span>Profile &amp; Vehicles</span>
                  </span>
                  <ChevronsRight className="h-5 w-5 text-zinc-400" />
                </Link>

                <Link
                  href="/bookings"
                  onClick={() => dialogRef.current?.close()}
                  className="flex min-h-[48px] items-center justify-between rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-4 py-3 text-base font-semibold text-[#0B0B0D] hover:border-[#FE181A]"
                >
                  <span className="flex items-center gap-3">
                    <Ticket className="h-5 w-5 text-[#FE181A]" />
                    <span>My Parking Passes</span>
                  </span>
                  <ChevronsRight className="h-5 w-5 text-zinc-400" />
                </Link>
              </>
            )}

            {user.role === "HOST" && (
              <Link
                href="/host"
                onClick={() => dialogRef.current?.close()}
                className="flex min-h-[48px] items-center justify-between rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-4 py-3 text-base font-semibold text-[#0B0B0D] hover:border-[#FE181A]"
              >
                <span className="flex items-center gap-3">
                  <Building2 className="h-5 w-5 text-[#FE181A]" />
                  <span>Host Dashboard</span>
                </span>
                <ChevronsRight className="h-5 w-5 text-zinc-400" />
              </Link>
            )}

            {user.role === "ADMIN" && (
              <Link
                href="/admin"
                onClick={() => dialogRef.current?.close()}
                className="flex min-h-[48px] items-center justify-between rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-4 py-3 text-base font-semibold text-[#0B0B0D] hover:border-[#FE181A]"
              >
                <span className="flex items-center gap-3">
                  <ShieldCheck className="h-5 w-5 text-[#FE181A]" />
                  <span>Admin Dashboard</span>
                </span>
                <ChevronsRight className="h-5 w-5 text-zinc-400" />
              </Link>
            )}

            <Link
              href="/settings"
              onClick={() => dialogRef.current?.close()}
              className="flex min-h-[48px] items-center justify-between rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-4 py-3 text-base font-semibold text-[#0B0B0D] hover:border-[#FE181A]"
            >
              <span className="flex items-center gap-3">
                <Settings className="h-5 w-5 text-[#FE181A]" />
                <span>Account Settings</span>
              </span>
              <ChevronsRight className="h-5 w-5 text-zinc-400" />
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="mt-2 flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#0B0B0D] px-4 py-3 text-base font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
            >
              <LogOut className="h-4 w-4 text-[#FE181A]" />
              <span>{loggingOut ? "Signing out..." : "Log out"}</span>
            </button>
          </div>
        </dialog>
      )}
    </>
  );
}
