"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CalendarDays,
  Car,
  Check,
  Clock,
  Lock,
} from "lucide-react";
import { formatPeso, getCurrentManilaDateAndTime } from "@/lib/format";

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
  openTime?: string;
  closeTime?: string;
  isBookable?: boolean;
  userRole?: "DRIVER" | "HOST" | "ADMIN" | null;
  kycStatus?: "PENDING" | "VERIFIED" | "REJECTED" | null;
  kycRejectionReason?: string | null;
  user: {
    id: string;
    name: string;
    defaultPlateNumber: string | null;
    vehicles?: {
      id: string;
      vehicleType: "CAR" | "MOTORCYCLE";
      details: string;
      plateNumber: string;
      isDefault: boolean;
    }[];
  } | null;
}

const DURATION_OPTIONS = [1, 2, 3, 4, 6, 8, 12];
const TIME_SLOTS = Array.from({ length: 18 }, (_, idx) => {
  const hour = idx + 6;
  const hh = String(hour).padStart(2, "0");
  const labelHour = hour % 12 === 0 ? 12 : hour % 12;
  const ampm = hour < 12 ? "AM" : "PM";
  return {
    value: `${hh}:00`,
    label: `${labelHour}:00 ${ampm}`,
  };
});

function getNext7ManilaDays() {
  const days: { dateStr: string; weekday: string; dayNum: string }[] = [];
  const now = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getTime() + i * 24 * 60 * 60 * 1000);
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Manila",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(d);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
    const dateStr = `${get("year")}-${get("month")}-${get("day")}`;
    const weekday = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Manila",
      weekday: "short",
    })
      .format(d)
      .toUpperCase();
    days.push({ dateStr, weekday, dayNum: get("day") });
  }
  return days;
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
  openTime,
  closeTime,
  isBookable = true,
  userRole = null,
  kycStatus = null,
  kycRejectionReason = null,
  user,
}: BookingWidgetProps) {
  const router = useRouter();
  const next7Days = useMemo(() => getNext7ManilaDays(), []);

  const [date, setDate] = useState(initialDate);
  const [showOtherDate, setShowOtherDate] = useState(
    () => !next7Days.some((d) => d.dateStr === initialDate),
  );
  const [time, setTime] = useState(initialTime);
  const [showCustomTime, setShowCustomTime] = useState(true);
  const [hours, setHours] = useState(initialHours);
  const [isOpenTimeSelected, setIsOpenTimeSelected] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const init = setTimeout(() => setNowMs(Date.now()), 0);
    const interval = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => {
      clearTimeout(init);
      clearInterval(interval);
    };
  }, []);
  const savedVehicles = user?.vehicles ?? [];
  const defaultSavedVehicle =
    savedVehicles.find(
      (v) =>
        v.isDefault && (supportsMotorcycle || v.vehicleType === "CAR"),
    ) ??
    savedVehicles.find(
      (v) => supportsMotorcycle || v.vehicleType === "CAR",
    ) ??
    null;

  const [vehicleType, setVehicleType] = useState<"CAR" | "MOTORCYCLE">(
    supportsMotorcycle
      ? (defaultSavedVehicle?.vehicleType ?? initialVehicleType)
      : "CAR",
  );
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(
    defaultSavedVehicle?.id ?? "",
  );
  const [plateNumber, setPlateNumber] = useState(
    defaultSavedVehicle?.plateNumber ?? user?.defaultPlateNumber ?? "",
  );
  const [availableSlots, setAvailableSlots] = useState(initialAvailableSlots);
  const [checkingSlots, setCheckingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const todayStr = next7Days[0]?.dateStr ?? "";
  const selectedStartMs = useMemo(() => {
    const parsed = new Date(`${date}T${time}:00+08:00`);
    return Number.isNaN(parsed.getTime()) ? 0 : parsed.getTime();
  }, [date, time]);
  const canUseOpenTime =
    date === todayStr &&
    selectedStartMs > 0 &&
    (nowMs === null || selectedStartMs <= nowMs + 90 * 60 * 1000);

  const isOpenTime = isOpenTimeSelected && canUseOpenTime;
  const activeRate = vehicleType === "MOTORCYCLE" ? motorcycleRate : hourlyRate;
  const effectiveHours = isOpenTime ? 1 : hours;
  const totalAmount = Math.round(activeRate * effectiveHours);
  const baseHours = Math.floor(hours);
  const hasHalfHour = hours % 1 === 0.5;

  const hasClosingTimeNotice =
    Boolean(closeTime) &&
    openTime !== closeTime &&
    !/24\s*h|24\/7|always/i.test(closeTime ?? "");

  function handleSelectNow() {
    const { dateStr, timeStr } = getCurrentManilaDateAndTime();
    setDate(dateStr);
    setShowOtherDate(false);
    setTime(timeStr);
    setShowCustomTime(!TIME_SLOTS.some((s) => s.value === timeStr));
  }

  useEffect(() => {
    const controller = new AbortController();
    async function checkAvailability() {
      setCheckingSlots(true);
      try {
        const params = new URLSearchParams({
          date,
          time,
          hours: String(effectiveHours),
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
  }, [establishmentId, date, time, effectiveHours]);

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
          isOpenTime,
          hours: effectiveHours,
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
    <div className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-lg">
      {/* Matte-Black Header Bar */}
      <div className="flex items-center justify-between bg-[#0B0B0D] px-6 py-4 text-white">
        <div>
          <span className="font-mono text-2xl font-extrabold tabular-nums text-white">
            {formatPeso(activeRate)}
          </span>
          <span className="text-sm text-zinc-400"> / hour</span>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold ${availableSlots > 0
            ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30"
            : "bg-zinc-800 text-zinc-300"
            }`}
        >
          {checkingSlots
            ? "Checking..."
            : availableSlots > 0
              ? `${availableSlots} of ${totalSlots} open`
              : "No slots open"}
        </span>
      </div>

      <form onSubmit={handleReserve} className="space-y-5 p-6">
        {/* Visual Vehicle Cards (only shown when no saved vehicles exist, e.g. guests) */}
        {supportsMotorcycle && savedVehicles.length === 0 && (
          <div>
            <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-zinc-500">
              Vehicle Type
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setVehicleType("CAR")}
                aria-pressed={vehicleType === "CAR"}
                className={`relative flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-2 px-3 py-3 text-center transition sm:flex-row sm:items-center sm:gap-2 sm:py-2.5 sm:pl-2.5 sm:pr-8 sm:text-left ${vehicleType === "CAR"
                  ? "border-[#FE181A] bg-[#FFF1F1]/50"
                  : "border-zinc-200 bg-white hover:border-zinc-300"
                  }`}
              >
                <img
                  src="/images/vehicle-car.webp"
                  alt="Car"
                  className="h-11 w-14 shrink-0 rounded-lg object-contain sm:h-10 sm:w-10"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0B0B0D]">Car</p>
                  <p className="font-mono text-xs font-semibold tabular-nums text-zinc-600">
                    {formatPeso(hourlyRate)}/hr
                  </p>
                </div>
                {vehicleType === "CAR" && (
                  <span className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full bg-[#FE181A] text-white">
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setVehicleType("MOTORCYCLE")}
                aria-pressed={vehicleType === "MOTORCYCLE"}
                className={`relative flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-2 px-3 py-3 text-center transition sm:flex-row sm:items-center sm:gap-2 sm:py-2.5 sm:pl-2.5 sm:pr-8 sm:text-left ${vehicleType === "MOTORCYCLE"
                  ? "border-[#FE181A] bg-[#FFF1F1]/50"
                  : "border-zinc-200 bg-white hover:border-zinc-300"
                  }`}
              >
                <img
                  src="/images/vehicle-motorcycle.webp"
                  alt="Motorcycle"
                  className="h-11 w-14 shrink-0 rounded-lg object-contain sm:h-10 sm:w-10"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0B0B0D]">Motorcycle</p>
                  <p className="font-mono text-xs font-semibold tabular-nums text-zinc-600">
                    {formatPeso(motorcycleRate)}/hr
                  </p>
                </div>
                {vehicleType === "MOTORCYCLE" && (
                  <span className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full bg-[#FE181A] text-white">
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  </span>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Ref #3 Horizontal 7-Day Date Strip */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-500">
              <CalendarDays className="h-3.5 w-3.5 text-[#FE181A]" />
              Select Date
            </span>
            <button
              type="button"
              onClick={() => setShowOtherDate((prev) => !prev)}
              className="cursor-pointer text-xs font-bold text-[#D91012] hover:underline"
            >
              {showOtherDate ? "Hide calendar" : "Other date"}
            </button>
          </div>

          <div className="snap-strip no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {next7Days.map((d) => {
              const selected = date === d.dateStr;
              return (
                <button
                  key={d.dateStr}
                  type="button"
                  onClick={() => {
                    setDate(d.dateStr);
                    setShowOtherDate(false);
                  }}
                  aria-pressed={selected}
                  className={`flex min-w-[54px] flex-1 cursor-pointer flex-col items-center rounded-2xl border py-2 transition ${selected
                    ? "border-[#FE181A] bg-[#FFF1F1]/60"
                    : "border-zinc-200 bg-[#F5F5F7]/60 hover:border-zinc-300"
                    }`}
                >
                  <span
                    className={`text-[10px] font-bold tracking-wider ${selected ? "text-[#D91012]" : "text-zinc-500"
                      }`}
                  >
                    {d.weekday}
                  </span>
                  <span
                    className={`mt-1 flex h-8 w-8 items-center justify-center rounded-full font-mono text-sm font-bold tabular-nums ${selected
                      ? "bg-[#FE181A] text-white shadow-sm"
                      : "text-[#0B0B0D]"
                      }`}
                  >
                    {d.dayNum}
                  </span>
                </button>
              );
            })}
          </div>

          {showOtherDate && (
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              aria-label="Custom parking date"
              className="mt-2.5 min-h-[44px] w-full rounded-xl border border-zinc-300 px-3 text-sm font-medium text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
            />
          )}
        </div>

        {/* Ref #3 Scrollable Time Pills */}
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-500">
              <Clock className="h-3.5 w-3.5 text-[#FE181A]" />
              Arrival Time (ETA)
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleSelectNow}
                className="cursor-pointer rounded-full border border-[#FE181A]/30 bg-[#FFF1F1] px-2.5 py-0.5 text-[11px] font-bold text-[#D91012] transition hover:bg-[#FE181A] hover:text-white"
              >
                Now
              </button>
              <button
                type="button"
                onClick={() => setShowCustomTime((prev) => !prev)}
                className="cursor-pointer text-xs font-bold text-[#D91012] hover:underline"
              >
                {showCustomTime ? "Use hourly pills" : "Custom time"}
              </button>
            </div>
          </div>

          {showCustomTime ? (
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              required
              aria-label="Custom arrival time"
              className="min-h-[44px] w-full rounded-xl border border-zinc-300 px-3 text-sm font-medium text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
            />
          ) : (
            <div className="snap-strip no-scrollbar flex gap-2 overflow-x-auto pb-1">
              {TIME_SLOTS.map((slot) => {
                const selected = time === slot.value;
                return (
                  <button
                    key={slot.value}
                    type="button"
                    onClick={() => setTime(slot.value)}
                    aria-pressed={selected}
                    className={`shrink-0 cursor-pointer rounded-full border px-3.5 py-2 font-mono text-xs font-bold tabular-nums transition ${selected
                      ? "border-[#FE181A] bg-[#FE181A] text-white shadow-sm"
                      : "border-zinc-200 bg-[#F5F5F7] text-[#0B0B0D] hover:border-zinc-300"
                      }`}
                  >
                    {slot.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Duration Chips */}
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
              Duration
            </span>
            <button
              type="button"
              disabled={isOpenTime}
              onClick={() => {
                if (isOpenTime) return;
                setHours(hasHalfHour ? baseHours : baseHours + 0.5);
              }}
              aria-pressed={!isOpenTime && hasHalfHour}
              className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-nums transition ${isOpenTime
                ? "cursor-not-allowed border-zinc-200 bg-zinc-100 text-zinc-400"
                : hasHalfHour
                  ? "cursor-pointer border-[#FE181A] bg-[#FE181A] text-white shadow-sm"
                  : "cursor-pointer border-zinc-200 bg-[#F5F5F7] text-zinc-700 hover:border-zinc-400"
                }`}
            >
              +30m
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {DURATION_OPTIONS.map((h) => {
              const selected = !isOpenTime && baseHours === h;
              return (
                <button
                  key={h}
                  type="button"
                  onClick={() => {
                    setIsOpenTimeSelected(false);
                    setHours(hasHalfHour ? h + 0.5 : h);
                  }}
                  aria-pressed={selected}
                  className={`min-h-[38px] min-w-[46px] cursor-pointer rounded-full border px-3 font-mono text-xs font-bold tabular-nums transition ${selected
                    ? "border-[#0B0B0D] bg-[#0B0B0D] text-white shadow-sm"
                    : "border-zinc-200 bg-white text-[#0B0B0D] hover:border-zinc-400"
                    }`}
                >
                  {h}h
                </button>
              );
            })}
            <button
              type="button"
              disabled={!canUseOpenTime}
              onClick={() => {
                if (!canUseOpenTime) return;
                setIsOpenTimeSelected(true);
              }}
              aria-pressed={isOpenTime}
              title={
                canUseOpenTime
                  ? "Pay 1h deposit now, settle remaining balance on exit"
                  : "Available for Today / Now arrivals only"
              }
              className={`min-h-[38px] rounded-full border px-3.5 text-xs font-bold transition ${!canUseOpenTime
                ? "cursor-not-allowed border-zinc-200 bg-zinc-100 text-zinc-400"
                : isOpenTime
                  ? "cursor-pointer border-[#0B0B0D] bg-[#0B0B0D] text-white shadow-sm"
                  : "cursor-pointer border-zinc-200 bg-white text-[#0B0B0D] hover:border-zinc-400"
                }`}
            >
              Open Time
            </button>
          </div>
          {!canUseOpenTime && (
            <p className="mt-1.5 text-[11px] text-zinc-500">
              Open Time is available for Today / Now arrivals only.
            </p>
          )}
          {isOpenTime && (
            <div className="mt-2 rounded-xl border border-zinc-200 bg-[#F5F5F7] px-3 py-2 text-xs text-zinc-600">
              <p>
                Pay a <strong className="text-[#0B0B0D]">1h deposit</strong> now.
                Your slot stays held until the attendant checks you out (billed
                in 30m increments with a 5m grace period).
              </p>
              {hasClosingTimeNotice && (
                <p className="mt-1 font-semibold text-amber-700">
                  Note: This lot closes at {closeTime} — check out before closing.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Saved Vehicle Selector (for logged-in drivers with saved vehicles) */}
        {savedVehicles.length > 0 && (
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-500">
                <Car className="h-3.5 w-3.5 text-[#FE181A]" />
                Saved Vehicle
              </span>
              <Link
                href="/profile"
                className="text-xs font-bold text-[#D91012] hover:underline"
              >
                Manage vehicles
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {savedVehicles.map((v) => {
                const disabled =
                  !supportsMotorcycle && v.vehicleType === "MOTORCYCLE";
                const active = selectedVehicleId === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setSelectedVehicleId(v.id);
                      setVehicleType(v.vehicleType);
                      setPlateNumber(v.plateNumber);
                    }}
                    className={`cursor-pointer rounded-2xl border px-3 py-2 text-left text-xs transition disabled:cursor-not-allowed disabled:opacity-45 ${active
                        ? "border-[#FE181A] bg-[#FFF1F1]/70 text-[#0B0B0D] shadow-xs"
                        : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
                      }`}
                  >
                    <span className="block font-bold">{v.details}</span>
                    <span className="font-mono text-[11px] font-semibold text-zinc-500">
                      {v.plateNumber} ·{" "}
                      {disabled
                        ? "Cars only"
                        : `${formatPeso(v.vehicleType === "MOTORCYCLE" ? motorcycleRate : hourlyRate)}/hr`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Plate Number */}
        <label className="flex flex-col gap-1.5">
          <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-500">
            <Car className="h-3.5 w-3.5 text-[#FE181A]" />
            Plate Number
          </span>
          <input
            type="text"
            value={plateNumber}
            onChange={(e) => {
              const next = e.target.value.toUpperCase();
              setPlateNumber(next);
              const matching = savedVehicles.find(
                (v) => v.id === selectedVehicleId,
              );
              if (matching && matching.plateNumber !== next) {
                setSelectedVehicleId("");
              }
            }}
            placeholder="e.g. NAA 4821"
            maxLength={16}
            required
            className="min-h-[48px] rounded-2xl border border-zinc-300 bg-[#F5F5F7] px-4 font-mono text-base font-bold uppercase tracking-widest text-[#0B0B0D] placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-zinc-400 focus:border-[#FE181A] focus:bg-white focus:outline-none"
          />
        </label>

        {/* Price Summary */}
        <div className="space-y-2 rounded-2xl border border-zinc-200 bg-[#F5F5F7] p-4 text-sm text-zinc-700">
          <div className="flex justify-between">
            <span>
              {isOpenTime
                ? `${formatPeso(activeRate)} × 1h deposit (Open Time)`
                : `${formatPeso(activeRate)} × ${hours} hour${hours > 1 ? "s" : ""}`}
            </span>
            <span className="font-mono font-semibold tabular-nums text-[#0B0B0D]">
              {formatPeso(totalAmount)}
            </span>
          </div>
          {isOpenTime && (
            <div className="flex justify-between text-xs text-zinc-500">
              <span>Remaining balance</span>
              <span>Billed on exit (30m increments)</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>Booking fee</span>
            <span className="font-bold text-emerald-700">Free</span>
          </div>
          <div className="flex justify-between border-t border-zinc-200 pt-2 text-base font-extrabold text-[#0B0B0D]">
            <span>{isOpenTime ? "Deposit due now" : "Total due"}</span>
            <span className="font-mono tabular-nums">{formatPeso(totalAmount)}</span>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-rose-700/40 bg-rose-50 p-3.5 text-sm font-medium text-rose-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
            <span>{error}</span>
          </div>
        )}

        {userRole === "HOST" || userRole === "ADMIN" ? (
          <div className="space-y-3 rounded-2xl border border-zinc-200 bg-[#F5F5F7] p-4 text-center">
            <p className="text-sm font-bold text-[#0B0B0D]">
              Viewing as {userRole === "HOST" ? "Host" : "Admin"} — Driver account required to book
            </p>
            <p className="text-xs text-zinc-600">
              {userRole === "HOST"
                ? "Host accounts manage parking listings, QR gate check-ins, and payouts."
                : "Admin accounts oversee platform approvals, KYC reviews, and disputes."}
            </p>
            <Link
              href={userRole === "HOST" ? "/host" : "/admin"}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-[#0B0B0D] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-zinc-800"
            >
              Go to {userRole === "HOST" ? "Host" : "Admin"} Dashboard
            </Link>
          </div>
        ) : !isBookable ? (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-center text-sm font-semibold text-amber-900">
            This parking listing is currently unavailable for new bookings.
          </div>
        ) : userRole === "DRIVER" && kycStatus === "REJECTED" ? (
          <div className="space-y-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-center">
            <p className="text-sm font-bold text-rose-900">
              Driver verification rejected
            </p>
            <p className="text-xs text-rose-800">
              {kycRejectionReason
                ? `${kycRejectionReason}. `
                : ""}
              Re-upload your OR/CR and driver&apos;s license to resume booking.
            </p>
            <Link
              href="/profile"
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-[#FE181A] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#D91012]"
            >
              Update Documents in Profile
            </Link>
          </div>
        ) : user ? (
          <button
            type="submit"
            disabled={submitting || availableSlots <= 0}
            className="inline-flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#FE181A] px-5 py-3 text-base font-bold text-white shadow-[0_6px_20px_rgba(254,24,26,0.35)] transition hover:bg-[#D91012] disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:shadow-none"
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
            className="inline-flex min-h-[52px] w-full items-center justify-center rounded-full bg-[#FE181A] px-5 py-3 text-base font-bold text-white shadow-[0_6px_20px_rgba(254,24,26,0.35)] transition hover:bg-[#D91012]"
          >
            Log in to Reserve ({formatPeso(totalAmount)})
          </Link>
        )}

        <p className="text-center text-xs text-zinc-500">
          Your slot is held for 20 minutes while you complete payment at{" "}
          {establishmentName}.
        </p>
      </form>
    </div>
  );
}
