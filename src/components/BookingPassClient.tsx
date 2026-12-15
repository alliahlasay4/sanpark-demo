"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Car,
  CheckCircle2,
  Info,
  MapPin,
  Printer,
} from "lucide-react";
import { formatDateTime, formatPeso, formatTimeRange } from "@/lib/format";

interface BookingPassProps {
  booking: {
    id: string;
    referenceCode: string;
    plateNumber: string;
    vehicleType: string;
    startTime: string;
    endTime: string;
    hours: number;
    hourlyRateApplied: number;
    totalAmount: number;
    status: string;
    establishment: {
      name: string;
      address: string;
      area: string;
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

export function BookingPassClient({
  booking,
  qrDataUrl,
  justPaid,
}: BookingPassProps) {
  const router = useRouter();
  const [cancelling, setCancelling] = useState(false);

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
          className="inline-flex min-h-[40px] items-center gap-2 text-sm font-semibold text-slate-700 hover:text-teal-700"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to My Bookings</span>
        </Link>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Printer className="h-4 w-4" />
          <span>Print Pass</span>
        </button>
      </div>

      {justPaid && (
        <div className="no-print mb-4 flex items-center gap-3 rounded-2xl border border-teal-200 bg-teal-50 p-4 text-teal-900">
          <CheckCircle2 className="h-6 w-6 shrink-0 text-teal-700" />
          <div>
            <p className="font-bold">Payment confirmed — your slot is reserved.</p>
            <p className="text-sm">
              Show this QR code or reference number to the parking attendant when you arrive.
            </p>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md">
        <div className="bg-slate-900 px-6 py-5 text-white flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-300">
              SanPark Digital Parking Pass
            </p>
            <h1 className="mt-1 font-mono text-3xl font-bold tracking-wider">
              {booking.referenceCode}
            </h1>
          </div>
          <span
            className={`rounded-full px-3.5 py-1 text-sm font-bold ${
              booking.status === "CONFIRMED"
                ? "bg-teal-500 text-white"
                : booking.status === "CHECKED_IN"
                  ? "bg-blue-500 text-white"
                  : "bg-slate-700 text-slate-200"
            }`}
          >
            {booking.status.replace("_", " ")}
          </span>
        </div>

        <div className="p-6 sm:p-8">
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
            <div className="shrink-0 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <img
                src={qrDataUrl}
                alt={`QR Code for ${booking.referenceCode}`}
                className="h-44 w-44"
              />
            </div>

            <div className="flex-1 space-y-3 text-center sm:text-left">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
                  {booking.establishment.area}
                </p>
                <h2 className="text-xl font-bold text-slate-900">
                  {booking.establishment.name}
                </h2>
                <p className="mt-1 flex items-start justify-center gap-1.5 text-sm text-slate-600 sm:justify-start">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                  <span>{booking.establishment.address}</span>
                </p>
              </div>

              <div className="space-y-1.5 border-t border-slate-100 pt-3 text-sm text-slate-700">
                <p className="flex items-center justify-center gap-2 font-semibold sm:justify-start">
                  <Calendar className="h-4 w-4 text-teal-700" />
                  <span>{formatTimeRange(booking.startTime, booking.endTime)}</span>
                </p>
                <p className="flex items-center justify-center gap-2 font-semibold sm:justify-start">
                  <Car className="h-4 w-4 text-teal-700" />
                  <span>
                    {booking.vehicleType} · Plate: {booking.plateNumber}
                  </span>
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-teal-200 bg-teal-50/70 p-4">
            <div className="flex items-start gap-2.5">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
              <div>
                <p className="text-sm font-bold text-teal-900">
                  Arrival Instructions
                </p>
                <p className="mt-0.5 text-sm text-teal-900/90">
                  {booking.establishment.instructions}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-600">
                Rate ({formatPeso(booking.hourlyRateApplied)}/hr × {booking.hours} hr
                {booking.hours > 1 ? "s" : ""})
              </span>
              <span className="font-semibold text-slate-900">
                {formatPeso(booking.totalAmount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Payment Method</span>
              <span className="font-semibold text-slate-900">
                {booking.payment?.method ?? "Pending"} ({booking.payment?.provider === "PAYMONGO" ? "PayMongo" : "Test Mode"})
              </span>
            </div>
            {booking.payment?.paidAt && (
              <div className="flex justify-between">
                <span className="text-slate-600">Paid At</span>
                <span className="font-medium text-slate-800">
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
                className="inline-flex min-h-[44px] cursor-pointer items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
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
