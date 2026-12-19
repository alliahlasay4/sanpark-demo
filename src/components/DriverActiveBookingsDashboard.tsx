"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  CreditCard,
  ExternalLink,
  MapPin,
  QrCode,
  RotateCcw,
} from "lucide-react";
import { formatTimeRange, getGoogleMapsDirectionsUrl } from "@/lib/format";
import { syncOfflinePassesFromList } from "@/lib/offline-passes";

export interface DashboardBooking {
  id: string;
  referenceCode: string;
  plateNumber: string;
  vehicleType: "CAR" | "MOTORCYCLE";
  status: "PENDING" | "CONFIRMED" | "CHECKED_IN" | "COMPLETED" | "CANCELLED" | "EXPIRED";
  startTime: string;
  endTime: string | null;
  holdExpiresAt: string | null;
  establishmentName: string;
  establishmentArea: string;
  establishmentLat: number;
  establishmentLng: number;
}

export interface LastBookedLot {
  slug: string;
  name: string;
  area: string;
  vehicleType: "CAR" | "MOTORCYCLE";
}

interface DriverActiveBookingsDashboardProps {
  activeBookings: DashboardBooking[];
  lastBookedLot: LastBookedLot | null;
}

function formatCountdown(totalSeconds: number): string {
  const days = Math.floor(totalSeconds / 86400);
  const rem = totalSeconds % 86400;
  const hrs = Math.floor(rem / 3600);
  const mins = Math.floor((rem % 3600) / 60);
  const secs = rem % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  const clock = `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return days > 0 ? `${days}d ${clock}` : clock;
}

function getLiveCountdown(booking: DashboardBooking, nowMs: number | null): {
  label: string;
  value: string;
  tone: "amber" | "emerald" | "neutral";
} {
  if (nowMs === null) {
    return { label: "Status", value: "--:--:--", tone: "neutral" };
  }

  if (booking.status === "PENDING") {
    const holdMs = booking.holdExpiresAt
      ? new Date(booking.holdExpiresAt).getTime()
      : nowMs;
    const secs = Math.max(0, Math.floor((holdMs - nowMs) / 1000));
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    return {
      label: "Hold expires in",
      value: `${mins}:${String(remSecs).padStart(2, "0")}`,
      tone: "amber",
    };
  }

  const startMs = new Date(booking.startTime).getTime();
  const endMs = booking.endTime ? new Date(booking.endTime).getTime() : null;

  if (nowMs < startMs) {
    return {
      label: "Arriving in",
      value: formatCountdown(Math.max(0, Math.floor((startMs - nowMs) / 1000))),
      tone: "neutral",
    };
  }

  if (endMs === null) {
    return {
      label: "Elapsed (Open Time)",
      value: formatCountdown(Math.max(0, Math.floor((nowMs - startMs) / 1000))),
      tone: "emerald",
    };
  }

  if (nowMs < endMs) {
    return {
      label: "Time remaining",
      value: formatCountdown(Math.max(0, Math.floor((endMs - nowMs) / 1000))),
      tone: "emerald",
    };
  }

  return { label: "Session ended", value: "00:00:00", tone: "neutral" };
}

export function DriverActiveBookingsDashboard({
  activeBookings,
  lastBookedLot,
}: DriverActiveBookingsDashboardProps) {
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [filter, setFilter] = useState<"ALL" | "CHECKED_IN" | "CONFIRMED" | "PENDING">("ALL");

  useEffect(() => {
    const init = setTimeout(() => setNowMs(Date.now()), 0);
    const interval = setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      clearTimeout(init);
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    void syncOfflinePassesFromList(
      activeBookings.map((b) => ({
        id: b.id,
        referenceCode: b.referenceCode,
        plateNumber: b.plateNumber,
        vehicleType: b.vehicleType,
        status: b.status,
        startTime: b.startTime,
        endTime: b.endTime,
        isOpenTime: b.endTime === null,
        establishmentName: b.establishmentName,
        establishmentArea: b.establishmentArea,
      })),
    );
  }, [activeBookings]);

  const parkedCount = activeBookings.filter(
    (b) => b.status === "CHECKED_IN",
  ).length;
  const upcomingCount = activeBookings.filter(
    (b) => b.status === "CONFIRMED",
  ).length;
  const unpaidCount = activeBookings.filter(
    (b) => b.status === "PENDING",
  ).length;

  const filteredBookings =
    filter === "ALL"
      ? activeBookings
      : activeBookings.filter((b) => b.status === filter);

  const filterTabs: {
    key: "ALL" | "CHECKED_IN" | "CONFIRMED" | "PENDING";
    label: string;
    count: number;
    dotClass?: string;
  }[] = [
    { key: "ALL", label: "All", count: activeBookings.length },
    ...(parkedCount > 0
      ? [
          {
            key: "CHECKED_IN" as const,
            label: "Parked",
            count: parkedCount,
            dotClass: "bg-emerald-500",
          },
        ]
      : []),
    ...(upcomingCount > 0
      ? [
          {
            key: "CONFIRMED" as const,
            label: "Upcoming",
            count: upcomingCount,
            dotClass: "bg-zinc-400",
          },
        ]
      : []),
    ...(unpaidCount > 0
      ? [
          {
            key: "PENDING" as const,
            label: "Unpaid",
            count: unpaidCount,
            dotClass: "bg-amber-500",
          },
        ]
      : []),
  ];

  return (
    <section
      aria-label="Active bookings dashboard"
      className="mx-auto max-w-7xl px-4 pt-7 sm:px-6 sm:pt-8"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-start">
          <h2 className="font-display text-lg font-extrabold tracking-tight text-[#0B0B0D] sm:text-xl">
            Active Bookings
          </h2>
          <Link
            href="/bookings"
            className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-[#D91012] hover:underline sm:hidden"
          >
            <span>View all</span>
            <ArrowRight className="h-4 w-4" />
          </Link>

          {activeBookings.length > 0 && (
            <div className="inline-flex w-full items-center gap-1 rounded-full border border-zinc-200 bg-white p-1 shadow-xs sm:w-auto">
              {filterTabs.map((tab) => {
                const active = filter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilter(tab.key)}
                    aria-pressed={active}
                    className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition sm:flex-initial ${
                      active
                        ? "bg-[#0B0B0D] text-white shadow-xs"
                        : "text-zinc-600 hover:text-[#0B0B0D]"
                    }`}
                  >
                    {tab.dotClass && (
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full ${tab.dotClass}`}
                      />
                    )}
                    <span>{tab.label}</span>
                    <span
                      className={`font-mono text-[11px] ${
                        active ? "text-zinc-300" : "text-zinc-400"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <Link
          href="/bookings"
          className="hidden shrink-0 items-center gap-1 text-sm font-bold text-[#D91012] hover:underline sm:inline-flex"
        >
          <span>View all</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {activeBookings.length > 0 ? (
        <div className="no-scrollbar mt-3.5 flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-1 md:grid md:grid-cols-2 md:gap-4 md:overflow-visible md:pb-0 lg:grid-cols-3">
          {filteredBookings.map((booking) => {
            const countdown = getLiveCountdown(booking, nowMs);
            const isPending = booking.status === "PENDING";
            const isCheckedIn = booking.status === "CHECKED_IN";

            return (
              <article
                key={booking.id}
                className="flex w-[85%] shrink-0 snap-start flex-col justify-between rounded-3xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-zinc-300 sm:w-[320px] sm:p-5 md:w-auto"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
                        isPending
                          ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                          : isCheckedIn
                            ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                            : "bg-zinc-100 text-[#0B0B0D] ring-1 ring-zinc-200"
                      }`}
                    >
                      {isPending
                        ? "Pending Payment"
                        : isCheckedIn
                          ? "Checked In"
                          : "Confirmed"}
                    </span>
                    <span className="font-mono text-xs font-bold text-zinc-500">
                      {booking.referenceCode}
                    </span>
                  </div>

                  <h3 className="mt-3 truncate font-display text-lg font-extrabold text-[#0B0B0D]">
                    {booking.establishmentName}
                  </h3>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-zinc-500">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#FE181A]" />
                    <span className="truncate">{booking.establishmentArea}</span>
                    <span>·</span>
                    <span className="font-mono font-bold text-[#0B0B0D]">
                      {booking.plateNumber}
                    </span>
                  </p>
                  <p className="mt-1.5 text-xs font-semibold text-zinc-700">
                    {formatTimeRange(booking.startTime, booking.endTime)}
                  </p>

                  <div
                    className={`mt-3 flex items-center justify-between rounded-2xl px-3.5 py-2 text-xs ${
                      countdown.tone === "amber"
                        ? "bg-amber-50 text-amber-900"
                        : countdown.tone === "emerald"
                          ? "bg-emerald-50 text-emerald-900"
                          : "bg-[#F5F5F7] text-[#0B0B0D]"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Clock className="h-3.5 w-3.5" />
                      {countdown.label}
                    </span>
                    <span className="font-mono text-sm font-extrabold tabular-nums">
                      {countdown.value}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-zinc-100 pt-3.5">
                  <Link
                    href={
                      isPending
                        ? `/checkout/${booking.id}`
                        : `/bookings/${booking.id}`
                    }
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#FE181A] px-4 text-xs font-bold text-white transition hover:bg-[#D91012]"
                  >
                    {isPending ? (
                      <>
                        <CreditCard className="h-3.5 w-3.5" />
                        <span>Pay Now</span>
                      </>
                    ) : (
                      <>
                        <QrCode className="h-3.5 w-3.5" />
                        <span>QR Pass</span>
                      </>
                    )}
                  </Link>
                  <a
                    href={getGoogleMapsDirectionsUrl(
                      booking.establishmentLat,
                      booking.establishmentLng,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-full border border-zinc-200 px-3.5 text-xs font-bold text-[#0B0B0D] transition hover:border-[#FE181A]"
                  >
                    <span>Directions</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm">
          <div>
            <p className="font-display text-base font-bold text-[#0B0B0D]">
              {lastBookedLot
                ? "No active parking right now"
                : "No active bookings yet"}
            </p>
            <p className="mt-0.5 text-sm text-zinc-600">
              {lastBookedLot
                ? `Need another slot at ${lastBookedLot.name} (${lastBookedLot.area})?`
                : "Reserve a guaranteed slot with a live QR gate pass."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {lastBookedLot ? (
              <>
                <Link
                  href={`/parking/${lastBookedLot.slug}?vehicleType=${lastBookedLot.vehicleType}`}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#FE181A] px-5 text-sm font-bold text-white transition hover:bg-[#D91012]"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Book {lastBookedLot.name} again</span>
                </Link>
                <Link
                  href="/explore"
                  className="inline-flex min-h-[42px] items-center rounded-full border border-zinc-200 px-4 text-sm font-bold text-[#0B0B0D] transition hover:border-[#FE181A]"
                >
                  Browse lots
                </Link>
              </>
            ) : (
              <Link
                href="/explore"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#FE181A] px-5 text-sm font-bold text-white transition hover:bg-[#D91012]"
              >
                <span>Browse Parking Lots</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
