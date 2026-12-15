"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Car, Clock, Lock } from "lucide-react";
import { formatPeso } from "@/lib/format";

interface BookingWidgetProps {
  establishmentId: string;
  establishmentSlug: string;
  establishmentName: string;
  hourlyRate: number;
  motorcycleRate: number;
  supportsMotorcycle: boolean;
  totalSlots: number;
  initialAvailableSlots: number;
  initialDate: string;
  initialTime: string;
  initialHours: number;
  initialVehicleType: "CAR" | "MOTORCYCLE";
  user: {
    id: string;
    name: string;
    defaultPlateNumber: string | null;
  } | null;
}

export function BookingWidget({
  establishmentId,
  establishmentSlug,
  establishmentName,
  hourlyRate,
  motorcycleRate,
  supportsMotorcycle,
  totalSlots,
  initialAvailableSlots,
  initialDate,
  initialTime,
  initialHours,
  initialVehicleType,
  user,
}: BookingWidgetProps) {
  const router = useRouter();
  const [date, setDate] = useState(initialDate);
  const [time, setTime] = useState(initialTime);
  const [hours, setHours] = useState(initialHours);
  const [vehicleType, setVehicleType] = useState<"CAR" | "MOTORCYCLE">(
    supportsMotorcycle ? initialVehicleType : "CAR",
  );
  const [plateNumber, setPlateNumber] = useState(
    user?.defaultPlateNumber ?? "",
  );
  const [availableSlots, setAvailableSlots] = useState(initialAvailableSlots);
  const [checkingSlots, setCheckingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeRate = vehicleType === "MOTORCYCLE" ? motorcycleRate : hourlyRate;
  const totalAmount = activeRate * hours;

  useEffect(() => {
    const controller = new AbortController();
    async function checkAvailability() {
      setCheckingSlots(true);
      try {
        const params = new URLSearchParams({
          date,
          time,
          hours: String(hours),
        });
        const res = await fetch(
          `/api/establishments/${establishmentId}?${params.toString()}`,
          { signal: controller.signal },
        );
        if (!res.ok) return;
        const data = await res.json();
        if (typeof data.establishment?.availableSlots === "number") {
          setAvailableSlots(data.establishment.availableSlots);
        }
      } catch {
        // Ignore aborted fetch
      } finally {
        setCheckingSlots(false);
      }
    }

    const t = setTimeout(checkAvailability, 200);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [establishmentId, date, time, hours]);

  async function handleReserve(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!user) {
      router.push(
        `/login?next=${encodeURIComponent(`/parking/${establishmentSlug}`)}`,
      );
      return;
    }

    if (!plateNumber.trim()) {
      setError("Please enter your vehicle plate number.");
      return;
    }

    setSubmitting(true);
    try {
      const startTime = new Date(`${date}T${time}:00+08:00`);
      const bookingRes = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          establishmentId,
          plateNumber: plateNumber.trim().toUpperCase(),
          vehicleType,
          startTime: startTime.toISOString(),
          hours,
        }),
      });

      const bookingData = await bookingRes.json();
      if (!bookingRes.ok) {
        setError(bookingData.error || "Could not reserve parking slot.");
        setSubmitting(false);
        return;
      }

      const bookingId = bookingData.booking.id;

      const checkoutRes = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId }),
      });

      const checkoutData = await checkoutRes.json();
      if (!checkoutRes.ok) {
        setError(checkoutData.error || "Could not start payment checkout.");
        setSubmitting(false);
        return;
      }

      if (
        typeof checkoutData.checkoutUrl === "string" &&
        checkoutData.checkoutUrl.startsWith("http")
      ) {
        window.location.href = checkoutData.checkoutUrl;
      } else {
        router.push(checkoutData.checkoutUrl || `/checkout/${bookingId}`);
      }
    } catch {
      setError("Network error while creating reservation. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-md">
      <div className="flex items-baseline justify-between border-b border-slate-100 pb-4">
        <div>
          <span className="text-3xl font-bold text-slate-900">
            {formatPeso(activeRate)}
          </span>
          <span className="text-base text-slate-500"> / hour</span>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-sm font-semibold ${
            availableSlots > 0
              ? "bg-teal-50 text-teal-800"
              : "bg-rose-50 text-rose-700"
          }`}
        >
          {checkingSlots
            ? "Checking..."
            : availableSlots > 0
              ? `${availableSlots} of ${totalSlots} slots open`
              : "No slots open"}
        </span>
      </div>

      <form onSubmit={handleReserve} className="mt-5 space-y-4">
        {supportsMotorcycle && (
          <div>
            <span className="block text-sm font-semibold text-slate-700 mb-1.5">
              Vehicle Type
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setVehicleType("CAR")}
                className={`min-h-[44px] cursor-pointer rounded-xl border px-3 text-sm font-semibold transition ${
                  vehicleType === "CAR"
                    ? "border-teal-700 bg-teal-50 text-teal-800"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                Car ({formatPeso(hourlyRate)}/hr)
              </button>
              <button
                type="button"
                onClick={() => setVehicleType("MOTORCYCLE")}
                className={`min-h-[44px] cursor-pointer rounded-xl border px-3 text-sm font-semibold transition ${
                  vehicleType === "MOTORCYCLE"
                    ? "border-teal-700 bg-teal-50 text-teal-800"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                Motorcycle ({formatPeso(motorcycleRate)}/hr)
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-slate-700">Date</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="min-h-[46px] rounded-xl border border-slate-300 px-3 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-slate-700">
              Arrival Time
            </span>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              required
              className="min-h-[46px] rounded-xl border border-slate-300 px-3 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-700">
            <Clock className="h-4 w-4 text-teal-700" />
            Duration
          </span>
          <select
            value={hours}
            onChange={(e) => setHours(Number(e.target.value))}
            className="min-h-[46px] rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
          >
            {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((h) => (
              <option key={h} value={h}>
                {h} hour{h > 1 ? "s" : ""}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-700">
            <Car className="h-4 w-4 text-teal-700" />
            Plate Number
          </span>
          <input
            type="text"
            value={plateNumber}
            onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
            placeholder="e.g. NAA 4821"
            maxLength={16}
            required
            className="min-h-[46px] rounded-xl border border-slate-300 px-3.5 text-base font-semibold uppercase tracking-wider text-slate-900 placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
          />
        </label>

        {/* Price Summary */}
        <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700 space-y-2 border border-slate-200">
          <div className="flex justify-between">
            <span>
              {formatPeso(activeRate)} × {hours} hour{hours > 1 ? "s" : ""}
            </span>
            <span className="font-medium text-slate-900">
              {formatPeso(totalAmount)}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Booking fee</span>
            <span className="font-medium text-teal-700">Free</span>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
            <span>Total due</span>
            <span>{formatPeso(totalAmount)}</span>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {user ? (
          <button
            type="submit"
            disabled={submitting || availableSlots <= 0}
            className="inline-flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-base font-semibold text-white shadow-sm hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <Lock className="h-4 w-4" />
            <span>
              {submitting
                ? "Holding slot..."
                : availableSlots <= 0
                  ? "No slots available for this time"
                  : `Continue to Payment (${formatPeso(totalAmount)})`}
            </span>
          </button>
        ) : (
          <Link
            href={`/login?next=${encodeURIComponent(`/parking/${establishmentSlug}`)}`}
            className="inline-flex min-h-[50px] w-full items-center justify-center rounded-xl bg-teal-700 px-5 py-3 text-base font-semibold text-white shadow-sm hover:bg-teal-800"
          >
            Log in to Reserve ({formatPeso(totalAmount)})
          </Link>
        )}

        <p className="text-center text-xs text-slate-500">
          Your slot is held for 10 minutes while you complete payment at{" "}
          {establishmentName}.
        </p>
      </form>
    </div>
  );
}
