"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Car,
  CheckCircle2,
  ExternalLink,
  Info,
  MapPin,
  Printer,
} from "lucide-react";
import {
  calculateOpenTimeBilling,
  formatDateTime,
  formatPeso,
  formatTimeRange,
  getGoogleMapsDirectionsUrl,
} from "@/lib/format";
import { upsertOfflinePass } from "@/lib/offline-passes";

interface BookingPassProps {
  booking: {
    id: string;
    referenceCode: string;
    plateNumber: string;
    vehicleType: string;
    startTime: string;
    endTime: string | null;
    hours: number;
    isOpenTime?: boolean;
    hourlyRateApplied: number;
    depositAmount?: number;
    totalAmount: number;
    checkedOutAt?: string | null;
    exitPaymentMethod?: string | null;
    status: string;
    establishment: {
      name: string;
      address: string;
      area: string;
      lat: number;
      lng: number;
      driveUrl?: string | null;
      instructions: string;
      openTime: string;
      closeTime: string;
    };
    payment: {
      provider: string;
      method: string | null;
      status: string;
      paidAt: string | null;
    } | null;
  };
  qrDataUrl: string;
  justPaid: boolean;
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

export function BookingPassClient({
  booking,
  qrDataUrl,
  justPaid,
}: BookingPassProps) {
  const router = useRouter();
  const [cancelling, setCancelling] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const init = setTimeout(() => setNowMs(Date.now()), 0);
    const interval = setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      clearTimeout(init);
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    void upsertOfflinePass({
      id: booking.id,
      referenceCode: booking.referenceCode,
      plateNumber: booking.plateNumber,
      vehicleType: booking.vehicleType,
      status: booking.status,
      startTime: booking.startTime,
      endTime: booking.endTime,
      isOpenTime: booking.isOpenTime,
      establishmentName: booking.establishment.name,
      establishmentArea: booking.establishment.area,
      establishmentAddress: booking.establishment.address,
      qrDataUrl,
    });
  }, [
    booking.id,
    booking.referenceCode,
    booking.plateNumber,
    booking.vehicleType,
    booking.status,
    booking.startTime,
    booking.endTime,
    booking.isOpenTime,
    booking.establishment.name,
    booking.establishment.area,
    booking.establishment.address,
    qrDataUrl,
  ]);

  const startMs = new Date(booking.startTime).getTime();
  const endMs = booking.endTime ? new Date(booking.endTime).getTime() : null;
  const totalWindowMs = endMs ? Math.max(1, endMs - startMs) : 1;

  const isLiveEligible =
    booking.status === "CONFIRMED" || booking.status === "CHECKED_IN";

  let timerLabel = "PASS STATUS";
  let timerDisplay = booking.status.replace("_", " ");
  let progress = 0;

  const liveBilling =
    booking.isOpenTime && nowMs !== null
      ? calculateOpenTimeBilling(
          booking.startTime,
          new Date(Math.max(nowMs, startMs)),
          booking.hourlyRateApplied,
          booking.depositAmount ?? booking.hourlyRateApplied,
        )
      : null;

  if (isLiveEligible) {
    if (nowMs === null) {
      timerLabel = "LOADING TIMER";
      timerDisplay = "--:--:--";
      progress = 1;
    } else if (nowMs < startMs) {
      timerLabel = "ARRIVING IN";
      timerDisplay = formatCountdown(Math.max(0, Math.floor((startMs - nowMs) / 1000)));
      progress = 1;
    } else if (booking.isOpenTime) {
      timerLabel = "ELAPSED TIME (OPEN TIME)";
      timerDisplay = formatCountdown(Math.max(0, Math.floor((nowMs - startMs) / 1000)));
      progress = 1;
    } else if (endMs !== null && nowMs < endMs) {
      timerLabel = "TIME REMAINING";
      timerDisplay = formatCountdown(Math.max(0, Math.floor((endMs - nowMs) / 1000)));
      progress = Math.max(0, Math.min(1, (endMs - nowMs) / totalWindowMs));
    } else {
      timerLabel = "SESSION ENDED";
      timerDisplay = "00:00:00";
      progress = 0;
    }
  }

  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);
  const topdownImage =
    booking.vehicleType === "MOTORCYCLE"
      ? "/images/topdown-motorcycle.svg"
      : "/images/topdown-car.svg";

  async function handleCancel() {
    setCancelling(true);
    try {
      const res = await fetch(`/api/bookings/${booking.id}/cancel`, {
        method: "POST",
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <div className="no-print mb-4 flex items-center justify-between">
        <Link
          href="/bookings"
          className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-[#0B0B0D] shadow-sm ring-1 ring-zinc-200 transition hover:ring-[#FE181A]"
        >
          <ArrowLeft className="h-4 w-4 text-[#FE181A]" />
          <span>Back to My Passes</span>
        </Link>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border border-zinc-300 bg-white px-4 text-sm font-bold text-[#0B0B0D] hover:bg-zinc-50"
        >
          <Printer className="h-4 w-4 text-[#FE181A]" />
          <span>Print Pass</span>
        </button>
      </div>

      {justPaid && (
        <div className="no-print mb-4 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
          <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
          <div>
            <p className="font-bold">Payment confirmed — your slot is reserved.</p>
            <p className="text-sm text-emerald-800">
              Show this QR code or reference number to the parking attendant when you arrive.
            </p>
          </div>
        </div>
      )}

      {/* Unified Boarding-Pass Card */}
      <div className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-xl">
        {/* Upper Matte-Black Live-Timer Section (Ref #2) */}
        <div className="relative bg-[#0B0B0D] px-6 pb-8 pt-6 text-white sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#FE181A]">
                SanPark Digital Pass
              </p>
              <h1 className="mt-1 font-mono text-2xl font-extrabold tracking-wider sm:text-3xl">
                {booking.referenceCode}
              </h1>
            </div>
            <span
              className={`rounded-full px-3.5 py-1 text-xs font-bold uppercase tracking-wide ${
                booking.status === "CONFIRMED" || booking.status === "CHECKED_IN"
                  ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30"
                  : booking.status === "PENDING"
                    ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/30"
                    : "bg-zinc-800 text-zinc-300"
              }`}
            >
              {booking.status.replace("_", " ")}
            </span>
          </div>

          {/* Circular Progress Ring + Overhead Vehicle Graphic */}
          <div className="mt-6 flex flex-col items-center">
            <div className="relative flex h-48 w-48 items-center justify-center">
              <svg
                className="h-full w-full -rotate-90"
                viewBox="0 0 200 200"
                aria-hidden="true"
              >
                <circle
                  cx="100"
                  cy="100"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="8"
                />
                {isLiveEligible && (
                  <circle
                    cx="100"
                    cy="100"
                    r={radius}
                    fill="none"
                    stroke="#FE181A"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    className="transition-[stroke-dashoffset] duration-700 ease-linear"
                  />
                )}
              </svg>

              <div className="absolute inset-0 flex items-center justify-center p-9">
                <img
                  src={topdownImage}
                  alt={booking.vehicleType}
                  className="h-full w-full object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.8)]"
                />
              </div>
            </div>

            <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-400">
              {timerLabel}
            </p>
            <p className="mt-1 font-mono text-3xl font-extrabold tabular-nums tracking-wider text-white sm:text-4xl">
              {timerDisplay}
            </p>
            {booking.isOpenTime && isLiveEligible && liveBilling && (
              <div className="mt-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-center text-xs text-zinc-300">
                <span>
                  Est. total:{" "}
                  <strong className="font-mono text-white">
                    {formatPeso(liveBilling.totalAmount)}
                  </strong>{" "}
                  ({liveBilling.billedHours}h)
                </span>
                <span className="mx-2 text-zinc-500">·</span>
                <span>
                  Balance due on exit:{" "}
                  <strong className="font-mono text-[#FE181A]">
                    {formatPeso(liveBilling.balanceDue)}
                  </strong>
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Perforated Ticket Divider */}
        <div className="relative flex items-center bg-white">
          <span className="-ml-3 h-6 w-6 rounded-full bg-[#F5F5F7] ring-1 ring-zinc-200/70" />
          <div className="w-full border-t-2 border-dashed border-zinc-200" />
          <span className="-mr-3 h-6 w-6 rounded-full bg-[#F5F5F7] ring-1 ring-zinc-200/70" />
        </div>

        {/* Lower Crisp White QR Gate Pass & Receipt */}
        <div className="p-6 sm:p-8">
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
            <div className="shrink-0 rounded-2xl border-2 border-[#0B0B0D] bg-white p-3 shadow-sm">
              <img
                src={qrDataUrl}
                alt={`QR Code for ${booking.referenceCode}`}
                className="h-44 w-44"
              />
            </div>

            <div className="flex-1 space-y-3 text-center sm:text-left">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#D91012]">
                  {booking.establishment.area}
                </p>
                <h2 className="font-display text-xl font-extrabold text-[#0B0B0D]">
                  {booking.establishment.name}
                </h2>
                <p className="mt-1 flex items-start justify-center gap-1.5 text-sm text-zinc-600 sm:justify-start">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#FE181A]" />
                  <span>{booking.establishment.address}</span>
                </p>
                <div className="mt-2.5 flex justify-center sm:justify-start">
                  <a
                    href={getGoogleMapsDirectionsUrl(
                      booking.establishment.lat,
                      booking.establishment.lng,
                      booking.establishment.driveUrl,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="no-print inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-zinc-200 bg-[#F5F5F7] px-3.5 py-1 text-xs font-bold text-[#0B0B0D] transition hover:border-[#FE181A] hover:text-[#D91012]"
                  >
                    <span>Directions in Google Maps</span>
                    <ExternalLink className="h-3.5 w-3.5 text-[#FE181A]" />
                  </a>
                </div>
              </div>

              <div className="space-y-2 border-t border-zinc-100 pt-3 text-sm text-zinc-700">
                <p className="flex items-center justify-center gap-2 font-semibold sm:justify-start">
                  <Calendar className="h-4 w-4 text-[#FE181A]" />
                  <span>{formatTimeRange(booking.startTime, booking.endTime)}</span>
                </p>
                <p className="flex items-center justify-center gap-2 font-mono text-xs font-bold uppercase sm:justify-start">
                  <Car className="h-4 w-4 text-[#FE181A]" />
                  <span>
                    {booking.vehicleType} · Plate: {booking.plateNumber}
                  </span>
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-2xl bg-[#0B0B0D] p-4 text-white">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#FE181A]" />
              <div>
                <p className="font-display text-sm font-bold text-white">
                  Arrival Instructions
                </p>
                <p className="mt-0.5 text-sm text-zinc-300">
                  {booking.establishment.instructions.trim() ||
                    "Show your SanPark QR pass to the gate attendant on arrival."}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 space-y-2 rounded-2xl border border-zinc-200 bg-[#F5F5F7] p-4 text-sm">
            <div className="flex justify-between">
              <span className="text-zinc-600">
                Rate ({formatPeso(booking.hourlyRateApplied)}/hr × {booking.hours} hr
                {booking.hours > 1 ? "s" : ""})
              </span>
              <span className="font-mono font-bold tabular-nums text-[#0B0B0D]">
                {formatPeso(booking.totalAmount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-600">Payment Method</span>
              <span className="font-semibold text-[#0B0B0D]">
                {booking.payment?.method ?? "Pending"}
                {booking.payment?.provider === "PAYMONGO" ? " (PayMongo)" : ""}
              </span>
            </div>
            {booking.payment?.paidAt && (
              <div className="flex justify-between">
                <span className="text-zinc-600">Paid At</span>
                <span className="font-medium text-zinc-800">
                  {formatDateTime(booking.payment.paidAt)}
                </span>
              </div>
            )}
          </div>

          {booking.status === "CONFIRMED" && (
            <div className="no-print mt-6 flex justify-end">
              <button
                type="button"
                disabled={cancelling}
                onClick={handleCancel}
                className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-zinc-300 bg-white px-5 py-2 text-sm font-bold text-[#0B0B0D] hover:bg-zinc-50 disabled:opacity-60"
              >
                {cancelling ? "Cancelling..." : "Cancel Reservation"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
