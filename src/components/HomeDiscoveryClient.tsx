"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  LocateFixed,
  QrCode,
  Search,
  ShieldCheck,
  Umbrella,
} from "lucide-react";
import { formatPeso, formatTimeRange } from "@/lib/format";
import {
  DriverActiveBookingsDashboard,
  type DashboardBooking,
  type LastBookedLot,
} from "@/components/DriverActiveBookingsDashboard";

export interface HomeLotItem {
  id: string;
  slug: string;
  name: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  hourlyRate: number;
  motorcycleRate: number;
  totalSlots: number;
  availableSlots: number;
  openTime: string;
  closeTime: string;
  isCovered: boolean;
  supportsMotorcycle: boolean;
  hasCctv: boolean;
  hasPwdAccess: boolean;
  imageUrl: string;
}

export interface ActiveBookingPreview {
  id: string;
  referenceCode: string;
  plateNumber: string;
  status: "PENDING" | "CONFIRMED" | "CHECKED_IN" | "COMPLETED" | "CANCELLED" | "EXPIRED";
  startTime: string;
  endTime: string | null;
  establishmentName: string;
  establishmentArea: string;
}

interface HomeDiscoveryClientProps {
  lots: HomeLotItem[];
  areas: string[];
  defaultDate: string;
  defaultTime: string;
  defaultHours: number;
  defaultVehicleType?: "CAR" | "MOTORCYCLE";
  showVehicleToggle?: boolean;
  sessionUser: {
    name: string;
    role: "DRIVER" | "HOST" | "ADMIN";
  } | null;
  activeBooking: ActiveBookingPreview | null;
  activeBookings: DashboardBooking[];
  lastBookedLot: LastBookedLot | null;
}

function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function HomeDiscoveryClient({
  lots,
  areas,
  defaultDate,
  defaultTime,
  defaultHours,
  defaultVehicleType = "CAR",
  showVehicleToggle = true,
  sessionUser,
  activeBooking,
  activeBookings,
  lastBookedLot,
}: HomeDiscoveryClientProps) {
  const router = useRouter();
  const trackRef = useRef<HTMLDivElement>(null);

  const isDriver = sessionUser?.role === "DRIVER";
  const isHost = sessionUser?.role === "HOST";
  const isAdmin = sessionUser?.role === "ADMIN";
  const firstName = sessionUser?.name.trim().split(/\s+/)[0] ?? "";

  const adminMetrics = useMemo(() => {
    const totalCapacity = lots.reduce((sum, lot) => sum + lot.totalSlots, 0);
    const totalOpen = lots.reduce((sum, lot) => sum + lot.availableSlots, 0);
    const totalOccupied = Math.max(0, totalCapacity - totalOpen);
    const occupancyPct =
      totalCapacity > 0 ? Math.round((totalOccupied / totalCapacity) * 100) : 0;
    return { totalCapacity, totalOpen, totalOccupied, occupancyPct };
  }, [lots]);

  const [query, setQuery] = useState("");
  const [vehicleType, setVehicleType] = useState<"CAR" | "MOTORCYCLE">(
    defaultVehicleType,
  );
  const [quickFilter, setQuickFilter] = useState<"ALL" | "COVERED" | "MOST_OPEN">("ALL");
  const [userCoords, setUserCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const vehicleEligibleLots = useMemo(() => {
    const base = lots
      .filter((lot) =>
        vehicleType === "MOTORCYCLE" ? lot.supportsMotorcycle : true,
      )
      .map((lot) => ({
        ...lot,
        distanceKm: userCoords
          ? haversineKm(userCoords.lat, userCoords.lng, lot.lat, lot.lng)
          : null,
      }));

    if (userCoords) {
      base.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
    }
    return base;
  }, [lots, vehicleType, userCoords]);

  const displayedLots = useMemo(() => {
    let filtered = vehicleEligibleLots;
    if (quickFilter === "COVERED") {
      filtered = filtered.filter((lot) => lot.isCovered);
    } else if (quickFilter === "MOST_OPEN") {
      filtered = [...filtered].sort((a, b) => b.availableSlots - a.availableSlots);
    }
    return filtered;
  }, [vehicleEligibleLots, quickFilter]);

  const snapshot = useMemo(() => {
    const totalOpenSlots = vehicleEligibleLots.reduce(
      (sum, lot) => sum + lot.availableSlots,
      0,
    );
    const rates = vehicleEligibleLots.map((lot) =>
      vehicleType === "MOTORCYCLE" ? lot.motorcycleRate : lot.hourlyRate,
    );
    const lowestRate = rates.length > 0 ? Math.min(...rates) : 0;
    const highlightedLot = userCoords
      ? vehicleEligibleLots[0] ?? null
      : [...vehicleEligibleLots].sort(
        (a, b) => b.availableSlots - a.availableSlots,
      )[0] ?? null;

    return { totalOpenSlots, lowestRate, highlightedLot };
  }, [vehicleEligibleLots, vehicleType, userCoords]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams({
      date: defaultDate,
      time: defaultTime,
      hours: String(defaultHours),
      vehicleType,
    });
    if (query.trim()) params.set("q", query.trim());
    router.push(`/explore?${params.toString()}`);
  }

  function handleLocateMe() {
    setLocationError(null);
    if (!("geolocation" in navigator)) {
      setLocationError("Location detection is unavailable in this browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setLocating(false);
      },
      () => {
        setLocationError("Unable to read your GPS location. Showing all partner lots.");
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 7000 },
    );
  }

  function scrollCarousel(direction: "prev" | "next") {
    const track = trackRef.current;
    if (!track) return;
    const step = Math.max(260, Math.round(track.clientWidth * 0.82));
    track.scrollBy({
      left: direction === "next" ? step : -step,
      behavior: "smooth",
    });
  }

  const exploreBaseParams = `date=${encodeURIComponent(defaultDate)}&time=${encodeURIComponent(defaultTime)}&hours=${defaultHours}&vehicleType=${vehicleType}`;

  return (
    <main className="flex-1">
      {/* Seamless Matte-Black Hero */}
      <section className="relative overflow-hidden rounded-b-[28px] bg-[#0B0B0D] text-white md:rounded-b-none">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#FE181A]/18 blur-3xl"
        />
        <div className="relative mx-auto max-w-7xl px-4 pb-7 pt-5 sm:px-6 lg:grid lg:grid-cols-12 lg:items-center lg:gap-10 lg:py-12">
          <div className="lg:col-span-7">
            <div className="max-w-2xl">
              {isAdmin ? (
                <>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#FE181A]">
                    Platform Governance
                  </p>
                  <h1 className="mt-1.5 font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
                    Welcome back, <span className="text-[#FE181A]">{firstName}</span>
                  </h1>
                  <p className="mt-2.5 max-w-xl text-sm text-zinc-300 sm:text-lg">
                    Review parking lot approvals, verify driver KYC documents, resolve disputes, and manage host payouts across SanPark.
                  </p>
                </>
              ) : isHost ? (
                <>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#FE181A]">
                    Host Operations
                  </p>
                  <h1 className="mt-1.5 font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
                    Welcome back, <span className="text-[#FE181A]">{firstName}</span>
                  </h1>
                  <p className="mt-2.5 max-w-xl text-sm text-zinc-300 sm:text-lg">
                    Manage your parking listings, scan QR gate passes for arriving drivers, and track your earnings and payouts.
                  </p>
                </>
              ) : isDriver ? (
                <>
                  <h1 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
                    Where to park, <span className="text-[#FE181A]">{firstName}?</span>
                  </h1>
                  <p className="mt-2.5 max-w-xl text-sm text-zinc-300 sm:text-lg">
                    Check live slot availability across partner lots and lock your next QR gate pass in seconds.
                  </p>
                </>
              ) : (
                <>
                  <h1 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
                    Find the best{" "}
                    <span className="text-[#FE181A]">parking space</span>
                  </h1>
                  <p className="mt-2.5 max-w-xl text-sm text-zinc-300 sm:text-lg">
                    Compare live hourly rates across partner establishments in the Philippines, lock your slot in seconds, and enter with an instant QR pass.
                  </p>
                </>
              )}
            </div>

            {/* Search Pill + GPS Locate Button (Reference #1) */}
            <form
              onSubmit={handleSearchSubmit}
              className="mt-5 flex max-w-2xl items-center gap-2.5 sm:mt-6"
            >
              <div className="flex min-h-[50px] flex-1 items-center gap-2.5 rounded-2xl bg-white px-4 shadow-xl ring-1 ring-white/10 focus-within:ring-2 focus-within:ring-[#FE181A] sm:min-h-[54px]">
                <Search className="h-5 w-5 shrink-0 text-zinc-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Find parking area, mall, or street..."
                  aria-label="Search parking area, mall, or street"
                  className="w-full bg-transparent text-sm text-[#0B0B0D] placeholder:text-zinc-400 focus:outline-none sm:text-base"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#FE181A] px-3.5 text-sm font-bold text-white transition hover:bg-[#D91012] sm:min-h-[40px] sm:px-4"
                >
                  Find
                </button>
              </div>

              <button
                type="button"
                onClick={handleLocateMe}
                disabled={locating}
                title="Sort lots nearest to me"
                aria-label="Use my current location"
                className={`flex h-[50px] w-[50px] shrink-0 cursor-pointer items-center justify-center rounded-2xl shadow-xl transition sm:h-[54px] sm:w-[54px] ${userCoords
                  ? "bg-[#FE181A] text-white"
                  : "bg-white text-[#0B0B0D] hover:bg-zinc-100"
                  } disabled:opacity-60`}
              >
                <LocateFixed className={`h-5 w-5 ${locating ? "animate-pulse" : ""}`} />
              </button>
            </form>

            {locationError && (
              <p className="mt-2.5 text-xs font-medium text-zinc-300">
                {locationError}
              </p>
            )}

            {/* Quick Area Pills: single-row horizontal scroll on mobile, wrapped on desktop */}
            <div className="no-scrollbar mt-4 flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:mt-5 md:flex-wrap md:overflow-visible md:pb-0">
              <Link
                href={`/explore?${exploreBaseParams}`}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full bg-[#FE181A] px-4 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#D91012] sm:min-h-[38px] sm:text-sm"
              >
                <span>Open Map</span>
                <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </Link>
              {areas.map((area) => (
                <Link
                  key={area}
                  href={`/explore?area=${encodeURIComponent(area)}&${exploreBaseParams}`}
                  className="inline-flex min-h-[36px] shrink-0 items-center rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-[#FE181A] hover:bg-white/12 hover:text-white sm:min-h-[38px] sm:px-4 sm:text-sm"
                >
                  {area}
                </Link>
              ))}
            </div>
          </div>

          {/* Desktop Right Hero Card: Admin Operations / Driver Active Pass / Guest Featured Lot */}
          {isAdmin ? (
            <aside className="hidden lg:block lg:col-span-5">
              <div className="rounded-3xl bg-white p-6 text-[#0B0B0D] shadow-2xl ring-1 ring-white/15">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Network Capacity
                  </span>
                  <span className="rounded-full bg-[#F5F5F7] px-2.5 py-1 text-[11px] font-bold text-[#0B0B0D]">
                    {lots.length} active lots
                  </span>
                </div>

                <div className="mt-4 flex items-baseline justify-between gap-3">
                  <p className="font-mono text-3xl font-extrabold tabular-nums text-[#0B0B0D]">
                    {adminMetrics.totalOpen}
                    <span className="ml-1.5 font-sans text-sm font-medium text-zinc-500">
                      of {adminMetrics.totalCapacity} open
                    </span>
                  </p>
                  <span className="font-mono text-sm font-bold tabular-nums text-[#D91012]">
                    {adminMetrics.occupancyPct}% occupied
                  </span>
                </div>

                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                  <div
                    className="h-full rounded-full bg-[#FE181A] transition-all"
                    style={{ width: `${Math.min(100, adminMetrics.occupancyPct)}%` }}
                  />
                </div>

                <div className="mt-5 flex items-center gap-2.5 border-t border-zinc-100 pt-4">
                  <Link
                    href="/admin"
                    className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0B0B0D] px-4 text-sm font-bold text-white transition hover:bg-zinc-800"
                  >
                    <span>Open Admin Dashboard</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href={`/explore?${exploreBaseParams}`}
                    className="inline-flex h-10 items-center justify-center rounded-full border border-zinc-200 px-4 text-sm font-bold text-[#0B0B0D] transition hover:border-[#FE181A]"
                  >
                    Live Map
                  </Link>
                </div>
              </div>
            </aside>
          ) : isDriver && activeBooking ? (
            <aside className="mt-5 lg:col-span-5 lg:mt-0">
              <div className="rounded-2xl bg-white p-4 text-[#0B0B0D] shadow-2xl ring-1 ring-white/15 sm:p-5 lg:rounded-3xl lg:p-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 lg:text-xs">
                    {activeBooking.status === "PENDING"
                      ? "Pending Checkout"
                      : activeBooking.status === "CHECKED_IN"
                        ? "Checked In"
                        : "Upcoming Pass"}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold lg:py-1 ${activeBooking.status === "PENDING"
                      ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                      : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                      }`}
                  >
                    {activeBooking.referenceCode}
                  </span>
                </div>

                <h2 className="mt-2 truncate font-display text-base font-extrabold text-[#0B0B0D] lg:mt-3 lg:text-xl">
                  {activeBooking.establishmentName}
                </h2>
                <p className="mt-0.5 text-xs font-medium text-zinc-500 lg:mt-1">
                  {activeBooking.establishmentArea} · Plate{" "}
                  <span className="font-mono font-bold text-[#0B0B0D]">
                    {activeBooking.plateNumber}
                  </span>
                </p>
                <p className="mt-1 text-xs font-semibold text-zinc-700 lg:mt-2">
                  {formatTimeRange(activeBooking.startTime, activeBooking.endTime)}
                </p>

                <div className="mt-3.5 flex items-center gap-2 border-t border-zinc-100 pt-3 lg:mt-5 lg:gap-2.5 lg:pt-4">
                  <Link
                    href={
                      activeBooking.status === "PENDING"
                        ? `/checkout/${activeBooking.id}`
                        : `/bookings/${activeBooking.id}`
                    }
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#FE181A] px-3.5 text-xs font-bold text-white transition hover:bg-[#D91012] lg:h-10 lg:px-4 lg:text-sm"
                  >
                    <QrCode className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
                    <span>
                      {activeBooking.status === "PENDING"
                        ? "Complete Payment"
                        : "Open QR Pass"}
                    </span>
                  </Link>
                  <Link
                    href="/bookings"
                    className="inline-flex h-9 items-center justify-center rounded-full border border-zinc-200 px-3.5 text-xs font-bold text-[#0B0B0D] transition hover:border-[#FE181A] lg:h-10 lg:px-4 lg:text-sm"
                  >
                    All Passes
                  </Link>
                </div>
              </div>
            </aside>
          ) : (
            snapshot.highlightedLot && (
              <aside className="hidden lg:block lg:col-span-5">
                <Link
                  href={`/parking/${snapshot.highlightedLot.slug}?${exploreBaseParams}`}
                  className="group block overflow-hidden rounded-3xl bg-white text-[#0B0B0D] shadow-2xl ring-1 ring-white/15 transition hover:ring-[#FE181A]"
                >
                  <div className="relative h-36 w-full overflow-hidden border-b border-zinc-100 bg-[#F4F4F6]">
                    <img
                      src={snapshot.highlightedLot.imageUrl}
                      alt={snapshot.highlightedLot.name}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <span className="absolute left-4 top-3.5 rounded-full bg-[#0B0B0D]/90 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
                      {userCoords ? "Nearest to you" : snapshot.highlightedLot.area}
                    </span>
                    <span className="absolute right-4 top-3.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                      {snapshot.highlightedLot.availableSlots} open now
                    </span>
                  </div>

                  <div className="p-5">
                    <h2 className="truncate font-display text-lg font-extrabold text-[#0B0B0D] group-hover:text-[#D91012]">
                      {snapshot.highlightedLot.name}
                    </h2>
                    <p className="mt-1 truncate text-xs text-zinc-500">
                      {snapshot.highlightedLot.address}
                    </p>

                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-zinc-100 pt-4">
                      <div>
                        <p className="font-mono text-xl font-extrabold tabular-nums text-[#0B0B0D]">
                          {formatPeso(
                            vehicleType === "MOTORCYCLE"
                              ? snapshot.highlightedLot.motorcycleRate
                              : snapshot.highlightedLot.hourlyRate,
                          )}
                          <span className="font-sans text-xs font-medium text-zinc-500">
                            {" "}/ hr
                          </span>
                        </p>
                        <p className="text-[11px] font-medium text-zinc-500">
                          Open {snapshot.highlightedLot.openTime} – {snapshot.highlightedLot.closeTime}
                        </p>
                      </div>

                      <span className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#FE181A] px-4 text-sm font-bold text-white transition group-hover:bg-[#D91012]">
                        <span>Reserve slot</span>
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    </div>
                  </div>
                </Link>

                <p className="mt-3 text-center text-xs text-zinc-400">
                  {snapshot.totalOpenSlots} open spaces across {vehicleEligibleLots.length} lots · Rates from{" "}
                  <span className="font-semibold text-zinc-200">
                    {formatPeso(snapshot.lowestRate)}/hr
                  </span>
                </p>
              </aside>
            )
          )}
        </div>
      </section>

      {/* Mobile Quick Shortcut for Signed-In Admin, Host, or Driver with Active Pass */}
      {isAdmin && (
        <section className="mx-auto max-w-7xl px-4 pt-4 md:hidden">
          <Link
            href="/admin"
            className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm"
          >
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#FE181A]">
                Platform Governance
              </p>
              <p className="text-sm font-bold text-[#0B0B0D]">
                {adminMetrics.totalOpen} of {adminMetrics.totalCapacity} slots open
              </p>
            </div>
            <span className="inline-flex h-9 items-center gap-1 rounded-full bg-[#0B0B0D] px-3.5 text-xs font-bold text-white">
              Dashboard
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        </section>
      )}

      {isHost && (
        <section className="mx-auto max-w-7xl px-4 pt-4 md:hidden">
          <Link
            href="/host"
            className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm"
          >
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#FE181A]">
                Host Operations
              </p>
              <p className="text-sm font-bold text-[#0B0B0D]">
                Open Gate Scanner &amp; Listings
              </p>
            </div>
            <span className="inline-flex h-9 items-center gap-1 rounded-full bg-[#0B0B0D] px-3.5 text-xs font-bold text-white">
              Dashboard
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        </section>
      )}

      {isDriver && (
        <DriverActiveBookingsDashboard
          activeBookings={activeBookings}
          lastBookedLot={lastBookedLot}
        />
      )}

      {/* Mobile-only Compact Vehicle Type Picker */}
      {showVehicleToggle && (
        <section className="mx-auto max-w-7xl px-4 pt-5 md:hidden">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setVehicleType("CAR")}
              aria-pressed={vehicleType === "CAR"}
              className={`group relative flex cursor-pointer items-center gap-2.5 rounded-2xl border-2 bg-white px-3 py-2.5 text-left transition ${vehicleType === "CAR"
                ? "border-[#FE181A] bg-[#FFF1F1]/40 shadow-sm"
                : "border-zinc-200 hover:border-zinc-300"
                }`}
            >
              <img
                src="/images/vehicle-car.webp"
                alt="Car"
                className="h-12 w-14 shrink-0 object-contain"
              />
              <div className="min-w-0">
                <span className="block font-display text-xs font-bold text-[#0B0B0D]">
                  Car / Sedan
                </span>
                <span className="text-[11px] font-medium text-zinc-500">
                  4-wheel bays
                </span>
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
              className={`group relative flex cursor-pointer items-center gap-2.5 rounded-2xl border-2 bg-white px-3 py-2.5 text-left transition ${vehicleType === "MOTORCYCLE"
                ? "border-[#FE181A] bg-[#FFF1F1]/40 shadow-sm"
                : "border-zinc-200 hover:border-zinc-300"
                }`}
            >
              <img
                src="/images/vehicle-motorcycle.webp"
                alt="Motorcycle"
                className="h-12 w-14 shrink-0 object-contain"
              />
              <div className="min-w-0 pr-3">
                <span className="block font-display text-xs font-bold text-[#0B0B0D]">
                  Motorcycle
                </span>
                <span className="text-[11px] font-medium text-zinc-500">
                  2-wheel bays
                </span>
              </div>
              {vehicleType === "MOTORCYCLE" && (
                <span className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full bg-[#FE181A] text-white">
                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                </span>
              )}
            </button>
          </div>
        </section>
      )}

      {/* Featured / Nearby Parking Lots */}
      <section
        className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-10"
        aria-roledescription="carousel"
        aria-label="Available parking lots"
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-[#0B0B0D] sm:text-2xl">
              {userCoords ? "Nearest parking right now" : "Available parking right now"}
            </h2>
            <p className="mt-1 text-sm text-zinc-600 sm:text-base">
              Live slot availability for {vehicleType === "MOTORCYCLE" ? "motorcycles" : "cars"} across {displayedLots.length} partner lots.
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 md:justify-end">
            {/* Desktop Inline Segmented Vehicle Switcher */}
            {showVehicleToggle && (
              <div
                role="group"
                aria-label="Vehicle type"
                className="hidden md:inline-flex items-center gap-1 rounded-2xl border border-zinc-200 bg-white p-1 shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setVehicleType("CAR")}
                  aria-pressed={vehicleType === "CAR"}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-1.5 text-sm font-bold transition ${vehicleType === "CAR"
                    ? "bg-[#0B0B0D] text-white shadow-sm"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-[#0B0B0D]"
                    }`}
                >
                  <img
                    src="/images/vehicle-car.webp"
                    alt=""
                    className="h-6 w-8 object-contain"
                  />
                  <span>Car / Sedan</span>
                </button>

                <button
                  type="button"
                  onClick={() => setVehicleType("MOTORCYCLE")}
                  aria-pressed={vehicleType === "MOTORCYCLE"}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-1.5 text-sm font-bold transition ${vehicleType === "MOTORCYCLE"
                    ? "bg-[#0B0B0D] text-white shadow-sm"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-[#0B0B0D]"
                    }`}
                >
                  <img
                    src="/images/vehicle-motorcycle.webp"
                    alt=""
                    className="h-6 w-8 object-contain"
                  />
                  <span>Motorcycle</span>
                </button>
              </div>
            )}

            <div className="flex md:hidden items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollCarousel("prev")}
                aria-label="Previous parking lot"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-zinc-300 bg-white text-[#0B0B0D] hover:border-[#FE181A]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollCarousel("next")}
                aria-label="Next parking lot"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-zinc-300 bg-white text-[#0B0B0D] hover:border-[#FE181A]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <Link
              href={`/explore?${exploreBaseParams}`}
              className="hidden sm:inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-4 text-sm font-bold text-[#0B0B0D] transition hover:border-[#FE181A] hover:text-[#D91012]"
            >
              <span>View all on map</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Quick Filter Chips */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {[
            { id: "ALL" as const, label: "All Lots" },
            { id: "COVERED" as const, label: "Covered Only" },
            { id: "MOST_OPEN" as const, label: "Most Open Slots" },
          ].map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setQuickFilter(chip.id)}
              aria-pressed={quickFilter === chip.id}
              className={`inline-flex min-h-[34px] cursor-pointer items-center rounded-full px-3.5 text-xs font-bold transition ${quickFilter === chip.id
                ? "bg-[#FE181A] text-white shadow-sm"
                : "border border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300"
                }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        <div
          ref={trackRef}
          tabIndex={0}
          role="group"
          aria-label="Parking lots"
          className="snap-strip no-scrollbar mt-5 flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 md:grid md:grid-cols-2 md:gap-6 md:overflow-visible lg:grid-cols-3"
        >
          {displayedLots.map((lot, idx) => {
            const activeRate =
              vehicleType === "MOTORCYCLE" ? lot.motorcycleRate : lot.hourlyRate;
            return (
              <Link
                key={lot.id}
                href={`/parking/${lot.slug}?${exploreBaseParams}`}
                role="group"
                aria-roledescription="slide"
                aria-label={`${idx + 1} of ${displayedLots.length}`}
                className="group flex w-[84%] shrink-0 snap-start flex-col overflow-hidden rounded-3xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-[#FE181A]/70 hover:shadow-lg md:w-auto md:p-5"
              >
                {/* Header matching Ref #1 card top */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#D91012]">
                      {lot.area}
                    </p>
                    <h3 className="mt-0.5 truncate font-display text-lg font-bold text-[#0B0B0D] group-hover:text-[#D91012]">
                      {lot.name}
                    </h3>
                  </div>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-[#0B0B0D] transition group-hover:bg-[#FE181A] group-hover:text-white">
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </div>

                {/* Distance & Hourly Rate Line */}
                <div className="mt-1.5 flex items-center gap-2 text-sm">
                  {lot.distanceKm !== null && (
                    <>
                      <span className="font-mono font-semibold tabular-nums text-zinc-600">
                        {lot.distanceKm.toFixed(1)} km
                      </span>
                      <span className="text-zinc-300">•</span>
                    </>
                  )}
                  <span className="font-mono font-bold tabular-nums text-[#0B0B0D]">
                    {formatPeso(activeRate)}/hr
                  </span>
                  <span className="text-zinc-300">•</span>
                  <span
                    className={`text-xs font-bold ${lot.availableSlots > 0
                      ? "text-emerald-700"
                      : "text-zinc-500"
                      }`}
                  >
                    {lot.availableSlots > 0
                      ? `${lot.availableSlots} open`
                      : "Full"}
                  </span>
                </div>

                {/* Mini-Map Preview */}
                <div className="relative mt-3.5 aspect-[16/10] w-full overflow-hidden rounded-2xl border border-zinc-100 bg-[#F4F4F6]">
                  <img
                    src={lot.imageUrl}
                    alt={`${lot.name} street preview`}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <span
                    className={`absolute right-3 top-3 rounded-full border px-2.5 py-1 text-[11px] font-bold shadow-sm ${lot.availableSlots > 0
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-zinc-700 bg-[#0B0B0D] text-white"
                      }`}
                  >
                    {lot.availableSlots > 0
                      ? `${lot.availableSlots}/${lot.totalSlots} slots`
                      : "Full next hr"}
                  </span>
                </div>

                {/* Address & Amenity Chips */}
                <p className="mt-3 line-clamp-1 text-xs text-zinc-500">
                  {lot.address}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs font-medium text-zinc-700">
                  {lot.isCovered && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-2.5 py-1">
                      <Umbrella className="h-3 w-3 text-[#FE181A]" />
                      Covered
                    </span>
                  )}
                  {lot.hasCctv && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-2.5 py-1">
                      <ShieldCheck className="h-3 w-3 text-[#FE181A]" />
                      CCTV
                    </span>
                  )}
                  {lot.hasPwdAccess && (
                    <span className="rounded-full bg-[#F5F5F7] px-2.5 py-1">
                      PWD
                    </span>
                  )}
                  <span className="ml-auto text-xs font-bold text-[#D91012]">
                    Reserve →
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3-Step Guide + Demo Callout (Guests only) */}
      {!sessionUser && (
        <section className="border-t border-zinc-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#0B0B0D]">
              How SanPark works
            </h2>
            <p className="mt-1 text-base text-zinc-600">
              Designed so any driver can lock a parking slot in under a minute.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5">
              <div className="flex items-start gap-4 rounded-2xl border border-zinc-200 bg-[#F5F5F7] p-4 md:block md:p-6">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B0B0D] font-display text-base font-extrabold text-[#FE181A] md:h-11 md:w-11 md:text-lg">
                  1
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#0B0B0D] md:mt-4 md:text-lg">
                    Pick a parking area
                  </h3>
                  <p className="mt-1 text-sm text-zinc-600 md:mt-1.5">
                    Browse the interactive map or list to check exact hourly rates, live open slots, and covered options near your destination.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 rounded-2xl border border-zinc-200 bg-[#F5F5F7] p-4 md:block md:p-6">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B0B0D] font-display text-base font-extrabold text-[#FE181A] md:h-11 md:w-11 md:text-lg">
                  2
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#0B0B0D] md:mt-4 md:text-lg">
                    Select time & plate
                  </h3>
                  <p className="mt-1 text-sm text-zinc-600 md:mt-1.5">
                    Tap your arrival date, time, and duration. See your exact upfront total with zero hidden booking fees.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 rounded-2xl border border-zinc-200 bg-[#F5F5F7] p-4 md:block md:p-6">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B0B0D] text-[#FE181A] md:h-11 md:w-11">
                  <QrCode className="h-5 w-5 md:h-6 md:w-6" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#0B0B0D] md:mt-4 md:text-lg">
                    Pay & scan your pass
                  </h3>
                  <p className="mt-1 text-sm text-zinc-600 md:mt-1.5">
                    Pay via GCash, Maya, QR Ph, or Card and show your live countdown pass & QR code at the entrance gate.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#0B0B0D] p-6 text-white sm:p-7">
              <div className="flex items-start gap-3.5">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[#FE181A]" />
                <div>
                  <h3 className="font-display text-lg font-bold text-white">
                    Ready to reserve your parking slot?
                  </h3>
                  <p className="mt-0.5 text-sm text-zinc-300 sm:text-base">
                    Sign in or create a free SanPark account to manage bookings, view QR gate passes, and park faster.
                  </p>
                </div>
              </div>
              <Link
                href="/login"
                className="inline-flex min-h-[46px] items-center justify-center rounded-full bg-[#FE181A] px-6 py-2.5 text-sm font-bold text-white shadow-[0_6px_18px_rgba(254,24,26,0.38)] transition hover:bg-[#D91012]"
              >
                Sign In
              </Link>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
