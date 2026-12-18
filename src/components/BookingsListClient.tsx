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
  CONFIRMED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CHECKED_IN: "bg-emerald-100 text-emerald-800 border-emerald-300",
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  CANCELLED: "bg-zinc-100 text-zinc-600 border-zinc-200",
  EXPIRED: "bg-zinc-200 text-zinc-700 border-zinc-300",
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
      <div className="inline-flex flex-wrap items-center gap-2 rounded-2xl border border-zinc-200 bg-white p-1.5 shadow-sm">
        <button
          type="button"
          onClick={() => setTab("upcoming")}
          className={`min-h-[40px] cursor-pointer rounded-xl px-4 text-sm font-bold transition ${
            tab === "upcoming"
              ? "bg-[#0B0B0D] text-white"
              : "text-zinc-600 hover:text-[#0B0B0D]"
          }`}
        >
          Active & Upcoming ({upcoming.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("past")}
          className={`min-h-[40px] cursor-pointer rounded-xl px-4 text-sm font-bold transition ${
            tab === "past"
              ? "bg-[#0B0B0D] text-white"
              : "text-zinc-600 hover:text-[#0B0B0D]"
          }`}
        >
          Cancelled & Expired ({past.length})
        </button>
      </div>

      {list.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-zinc-200 bg-white p-10 text-center shadow-sm">
          <p className="font-display text-lg font-bold text-[#0B0B0D]">
            No {tab === "upcoming" ? "active" : "past"} bookings
          </p>
          <p className="mt-1 text-base text-zinc-600">
            Find an open parking space near your destination across the Philippines.
          </p>
          <Link
            href="/explore"
            className="mt-5 inline-flex min-h-[48px] items-center rounded-full bg-[#FE181A] px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#D91012]"
          >
            Find Parking
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {list.map((b) => (
            <div
              key={b.id}
              className="overflow-hidden rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:border-zinc-300"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="rounded-lg bg-[#0B0B0D] px-2.5 py-1 font-mono text-xs font-bold tracking-wider text-white">
                      {b.referenceCode}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                        STATUS_STYLES[b.status] ??
                        "border-zinc-200 bg-zinc-100 text-zinc-700"
                      }`}
                    >
                      {b.status.replace("_", " ")}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-xl font-bold text-[#0B0B0D]">
                    {b.establishment.name}
                  </h3>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-zinc-600">
                    <MapPin className="h-4 w-4 shrink-0 text-[#FE181A]" />
                    <span>{b.establishment.address}</span>
                  </p>
                </div>

                <div className="text-left sm:text-right">
                  <p className="font-mono text-2xl font-extrabold tabular-nums text-[#0B0B0D]">
                    {formatPeso(b.totalAmount)}
                  </p>
                  <p className="text-xs font-medium text-zinc-500">
                    {b.hours} hr{b.hours > 1 ? "s" : ""} ·{" "}
                    {b.payment?.status === "PAID"
                      ? b.payment.method
                        ? `Paid (${b.payment.method})`
                        : "Paid"
                      : "Payment pending"}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-dashed border-zinc-200 pt-4 text-sm text-zinc-700">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Calendar className="h-4 w-4 text-[#FE181A]" />
                  {formatTimeRange(b.startTime, b.endTime)}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase">
                  <Car className="h-4 w-4 text-[#FE181A]" />
                  {b.vehicleType} · {b.plateNumber}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                {b.status === "PENDING" ? (
                  <Link
                    href={`/checkout/${b.id}`}
                    className="inline-flex min-h-[44px] items-center rounded-full bg-[#FE181A] px-5 py-2 text-sm font-bold text-white shadow-sm hover:bg-[#D91012]"
                  >
                    Complete Payment →
                  </Link>
                ) : (
                  <Link
                    href={`/bookings/${b.id}`}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#FE181A] px-5 py-2 text-sm font-bold text-white shadow-sm hover:bg-[#D91012]"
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
                    className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-zinc-300 bg-white px-5 py-2 text-sm font-bold text-[#0B0B0D] hover:bg-zinc-50 disabled:opacity-60"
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
