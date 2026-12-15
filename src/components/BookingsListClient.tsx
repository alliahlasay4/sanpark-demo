"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Calendar, Car, MapPin, QrCode } from "lucide-react";
import { formatPeso, formatTimeRange } from "@/lib/format";

export interface BookingSummaryItem {
  id: string;
  referenceCode: string;
  plateNumber: string;
  vehicleType: string;
  startTime: string;
  endTime: string;
  hours: number;
  totalAmount: number;
  status: string;
  establishment: {
    id: string;
    slug: string;
    name: string;
    area: string;
    address: string;
  };
  payment: {
    status: string;
    method: string | null;
  } | null;
}

const STATUS_STYLES: Record<string, string> = {
  CONFIRMED: "bg-teal-50 text-teal-800 border-teal-200",
  CHECKED_IN: "bg-blue-50 text-blue-800 border-blue-200",
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  CANCELLED: "bg-slate-100 text-slate-600 border-slate-200",
  EXPIRED: "bg-rose-50 text-rose-700 border-rose-200",
};

export function BookingsListClient({
  bookings,
}: {
  bookings: BookingSummaryItem[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const upcoming = bookings.filter((b) =>
    ["PENDING", "CONFIRMED", "CHECKED_IN"].includes(b.status),
  );
  const past = bookings.filter((b) =>
    ["CANCELLED", "EXPIRED"].includes(b.status),
  );

  const list = tab === "upcoming" ? upcoming : past;

  async function handleCancel(bookingId: string) {
    setCancellingId(bookingId);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/cancel`, {
        method: "POST",
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-4">
        <button
          type="button"
          onClick={() => setTab("upcoming")}
          className={`min-h-[42px] cursor-pointer rounded-xl px-4 text-sm font-semibold transition ${
            tab === "upcoming"
              ? "bg-slate-900 text-white"
              : "bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
          }`}
        >
          Active & Upcoming ({upcoming.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("past")}
          className={`min-h-[42px] cursor-pointer rounded-xl px-4 text-sm font-semibold transition ${
            tab === "past"
              ? "bg-slate-900 text-white"
              : "bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
          }`}
        >
          Cancelled & Expired ({past.length})
        </button>
      </div>

      {list.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-lg font-bold text-slate-900">
            No {tab === "upcoming" ? "active" : "past"} bookings
          </p>
          <p className="mt-1 text-base text-slate-600">
            Find an open parking space near your destination in San Juan City.
          </p>
          <Link
            href="/explore"
            className="mt-5 inline-flex min-h-[46px] items-center rounded-xl bg-teal-700 px-5 py-2.5 text-base font-semibold text-white hover:bg-teal-800"
          >
            Find Parking
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {list.map((b) => (
            <div
              key={b.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-sm font-bold text-slate-900">
                      {b.referenceCode}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                        STATUS_STYLES[b.status] ??
                        "bg-slate-100 text-slate-700 border-slate-200"
                      }`}
                    >
                      {b.status.replace("_", " ")}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-xl font-bold text-slate-900">
                    {b.establishment.name}
                  </h3>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                    <MapPin className="h-4 w-4 text-teal-700 shrink-0" />
                    <span>{b.establishment.address}</span>
                  </p>
                </div>

                <div className="text-left sm:text-right">
                  <p className="text-2xl font-bold text-slate-900">
                    {formatPeso(b.totalAmount)}
                  </p>
                  <p className="text-xs font-medium text-slate-500">
                    {b.hours} hr{b.hours > 1 ? "s" : ""} ·{" "}
                    {b.payment?.status === "PAID"
                      ? `Paid (${b.payment.method ?? "TEST"})`
                      : "Payment pending"}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-4 text-sm text-slate-700">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Calendar className="h-4 w-4 text-teal-700" />
                  {formatTimeRange(b.startTime, b.endTime)}
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Car className="h-4 w-4 text-teal-700" />
                  {b.vehicleType} · {b.plateNumber}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                {b.status === "PENDING" ? (
                  <Link
                    href={`/checkout/${b.id}`}
                    className="inline-flex min-h-[44px] items-center rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                  >
                    Complete Payment →
                  </Link>
                ) : (
                  <Link
                    href={`/bookings/${b.id}`}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                  >
                    <QrCode className="h-4 w-4" />
                    <span>View Parking Pass</span>
                  </Link>
                )}

                {(b.status === "PENDING" || b.status === "CONFIRMED") && (
                  <button
                    type="button"
                    disabled={cancellingId === b.id}
                    onClick={() => handleCancel(b.id)}
                    className="inline-flex min-h-[44px] cursor-pointer items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    {cancellingId === b.id ? "Cancelling..." : "Cancel Booking"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
