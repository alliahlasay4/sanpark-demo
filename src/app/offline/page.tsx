import type { Metadata } from "next";
import Link from "next/link";
import { OfflinePassesClient } from "@/components/OfflinePassesClient";

export const metadata: Metadata = {
  title: "Offline Gate Passes — SanPark",
  description: "Access your saved SanPark QR gate passes while offline.",
};

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F7] text-[#0B0B0D]">
      <header className="border-b border-white/10 bg-[#0B0B0D] pt-[env(safe-area-inset-top)] text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-xl text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FE181A]"
          >
            <span className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-[#FE181A] font-display text-xl font-extrabold text-white shadow-[0_4px_14px_rgba(254,24,26,0.45)]">
              P
              <span className="absolute -bottom-0.5 right-1 h-2 w-2 rounded-full bg-white ring-2 ring-[#FE181A]" />
            </span>
            <span className="flex flex-col leading-tight">
              <span className="font-display text-lg font-extrabold tracking-tight text-white">
                San<span className="text-[#FE181A]">Park</span>
              </span>
              <span className="text-[11px] font-medium tracking-wide text-zinc-400">
                Offline Pass Vault
              </span>
            </span>
          </Link>

          <Link
            href="/"
            className="inline-flex min-h-[38px] items-center rounded-full border border-white/20 px-4 py-1.5 text-xs font-semibold text-white transition hover:border-white/40 hover:bg-white/10"
          >
            Back to Home
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <OfflinePassesClient />
      </main>
    </div>
  );
}
