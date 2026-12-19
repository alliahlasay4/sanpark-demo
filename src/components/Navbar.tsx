import { Suspense } from "react";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { NavbarClient } from "./NavbarClient";
import { MobileBottomNav } from "./MobileBottomNav";

export async function Navbar() {
  const user = await getSessionUser();

  const serializedUser = user
    ? {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        walletBalance: user.walletBalance,
      }
    : null;

  return (
    <>
      <header className="no-print sticky top-0 z-40 border-b border-white/10 bg-[#0B0B0D] pt-[env(safe-area-inset-top)] text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-xl text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE181A]"
          >
            <span className="relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-black ring-1 ring-white/15">
              <img
                src="/images/sanpark-logo.png"
                alt="SanPark"
                className="h-full w-full scale-125 object-contain"
              />
            </span>
            <span className="flex flex-col leading-tight">
              <span className="font-display text-lg font-extrabold tracking-tight text-white">
                San<span className="text-[#FE181A]">Park</span>
              </span>
              <span className="text-[11px] font-medium tracking-wide text-zinc-400">
                Book. Park. Go.
              </span>
            </span>
          </Link>

          <NavbarClient user={serializedUser} />
        </div>
      </header>

      <Suspense fallback={null}>
        <MobileBottomNav user={serializedUser} />
      </Suspense>
    </>
  );
}
