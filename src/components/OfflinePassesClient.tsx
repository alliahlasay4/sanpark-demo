"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Car,
  MapPin,
  QrCode,
  RefreshCw,
  Ticket,
  WifiOff,
} from "lucide-react";
import { formatTimeRange } from "@/lib/format";
import {
  type OfflinePassSnapshot,
  readOfflinePasses,
} from "@/lib/offline-passes";

export function OfflinePassesClient() {
  const [passes, setPasses] = useState<OfflinePassSnapshot[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [isOnline, setIsOnline] = useState(false);

  useEffect(() => {
    const syncState = () => {
      setPasses(readOfflinePasses());
      setIsOnline(navigator.onLine);
      setLoaded(true);
    };
    const init = setTimeout(syncState, 0);

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      clearTimeout(init);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0B0B0D] text-white">
              <WifiOff className="h-6 w-6 text-[#FE181A]" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#FE181A]">
                {isOnline ? "Connection Restored" : "Offline Mode"}
              </p>
              <h1 className="mt-0.5 font-display text-2xl font-extrabold tracking-tight text-[#0B0B0D]">
                {isOnline
                  ? "You are back online"
                  : "No signal? Your gate passes still work."}
              </h1>
              <p className="mt-1 text-sm text-zinc-600">
                {isOnline
                  ? "Your connection is active again. Return to SanPark to view live timers and availability."
                  : "Present any saved QR pass below at the parking gate even inside underground garages."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-[#0B0B0D] transition hover:border-[#0B0B0D]"
            >
              <RefreshCw className="h-4 w-4 text-[#FE181A]" />
              <span>Retry</span>
            </button>
            <Link
              href="/bookings"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#FE181A] px-5 py-2 text-sm font-bold text-white shadow-[0_4px_14px_rgba(254,24,26,0.35)] transition hover:bg-[#D91012]"
            >
              <Ticket className="h-4 w-4" />
              <span>My Passes</span>
            </Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="saved-passes-heading">
        <div className="mb-3 flex items-center justify-between">
          <h2
            id="saved-passes-heading"
            className="font-display text-lg font-bold text-[#0B0B0D]"
          >
            Saved Active QR Gate Passes
          </h2>
          {loaded && passes.length > 0 && (
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
              {passes.length} saved on device
            </span>
          )}
        </div>

        {!loaded ? (
          <div
            aria-busy="true"
            aria-label="Loading saved passes"
            className="h-48 animate-pulse rounded-3xl border border-zinc-200 bg-white"
          />
        ) : passes.length === 0 ? (
          <div
            role="status"
            className="rounded-3xl border border-zinc-200 bg-white p-8 text-center"
          >
            <QrCode className="mx-auto h-10 w-10 text-zinc-400" />
            <h3 className="mt-3 font-display text-base font-bold text-[#0B0B0D]">
              No active passes cached on this device
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-zinc-600">
              Active and checked-in reservations are saved automatically whenever you open SanPark while connected.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Link
                href="/"
                className="inline-flex min-h-[42px] items-center rounded-full bg-[#0B0B0D] px-5 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800"
              >
                Go to Home
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {passes.map((pass) => (
              <article
                key={pass.id}
                className="flex flex-col justify-between rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                      {pass.status.replace("_", " ")}
                    </span>
                    <span className="font-mono text-xs font-bold text-zinc-500">
                      {pass.referenceCode}
                    </span>
                  </div>

                  <h3 className="mt-3 font-display text-lg font-extrabold text-[#0B0B0D]">
                    {pass.establishmentName}
                  </h3>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#FE181A]" />
                    <span>
                      {pass.establishmentAddress || pass.establishmentArea}
                    </span>
                  </p>

                  <div className="mt-4 flex items-center justify-center rounded-2xl border border-zinc-200 bg-[#F5F5F7] p-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={pass.qrDataUrl}
                      alt={`QR gate pass for ${pass.referenceCode}`}
                      width={200}
                      height={200}
                      className="h-44 w-44 rounded-xl bg-white p-2 shadow-sm"
                    />
                  </div>
                </div>

                <div className="mt-4 space-y-2 border-t border-zinc-100 pt-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-zinc-500">
                      <Car className="h-4 w-4 text-[#FE181A]" />
                      <span>Plate ({pass.vehicleType})</span>
                    </span>
                    <span className="rounded-lg bg-[#0B0B0D] px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                      {pass.plateNumber}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-zinc-600">
                    <span>Schedule</span>
                    <span className="font-semibold text-[#0B0B0D]">
                      {pass.endTime
                        ? formatTimeRange(pass.startTime, pass.endTime)
                        : "Open Time"}
                    </span>
                  </div>
                  <Link
                    href={`/bookings/${pass.id}`}
                    className="mt-2 flex min-h-[40px] w-full items-center justify-center rounded-xl border border-zinc-200 bg-[#F5F5F7] px-3 py-2 text-xs font-bold text-[#0B0B0D] transition hover:border-[#FE181A]"
                  >
                    Open Full Cached Pass
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
