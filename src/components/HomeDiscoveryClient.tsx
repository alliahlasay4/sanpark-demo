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
  MapPin,
  QrCode,
  Search,
  ShieldCheck,
  Umbrella,
} from "lucide-react";
import { formatPeso } from "@/lib/format";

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

interface HomeDiscoveryClientProps {
  lots: HomeLotItem[];
  areas: string[];
  defaultDate: string;
  defaultTime: string;
  defaultHours: number;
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
}: HomeDiscoveryClientProps) {
  const router = useRouter();
  const trackRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState("");
  const [vehicleType, setVehicleType] = useState<"CAR" | "MOTORCYCLE">("CAR");
  const [userCoords, setUserCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const displayedLots = useMemo(() => {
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
        <div className="relative mx-auto max-w-7xl px-4 pb-8 pt-6 sm:px-6 lg:py-12">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-zinc-200">
              <MapPin className="h-3.5 w-3.5 text-[#FE181A]" />
              <span>
                {userCoords
                  ? "Sorted nearest to your GPS location"
                  : "Philippines · Partner Parking Network"}
              </span>
            </div>

            <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              Find the best{" "}
              <span className="text-[#FE181A]">parking space</span>
            </h1>
            <p className="mt-2.5 max-w-2xl text-base text-zinc-300 sm:text-lg">
              Compare live hourly rates across partner establishments in the Philippines, lock your slot in seconds, and enter with an instant QR pass.
            </p>
          </div>

          {/* Search Pill + GPS Locate Button (Reference #1) */}
          <form
            onSubmit={handleSearchSubmit}
            className="mt-6 flex max-w-2xl items-center gap-2.5"
          >
            <div className="flex min-h-[54px] flex-1 items-center gap-2.5 rounded-2xl bg-white px-4 shadow-xl ring-1 ring-white/10 focus-within:ring-2 focus-within:ring-[#FE181A]">
              <Search className="h-5 w-5 shrink-0 text-zinc-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Find parking area, mall, or street..."
                aria-label="Search parking area, mall, or street"
                className="w-full bg-transparent text-base text-[#0B0B0D] placeholder:text-zinc-400 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#FE181A] px-4 text-sm font-bold text-white transition hover:bg-[#D91012]"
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
              className={`flex h-[54px] w-[54px] shrink-0 cursor-pointer items-center justify-center rounded-2xl transition shadow-xl ${
                userCoords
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

          {/* Quick Area Pills */}
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Link
              href={`/explore?${exploreBaseParams}`}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#FE181A] px-4 py-1.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#D91012]"
            >
              <span>Open Map</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            {areas.map((area) => (
              <Link
                key={area}
                href={`/explore?area=${encodeURIComponent(area)}&${exploreBaseParams}`}
                className="inline-flex min-h-[38px] items-center rounded-full border border-white/15 bg-white/8 px-4 py-1.5 text-sm font-medium text-zinc-200 transition hover:border-[#FE181A] hover:bg-white/12 hover:text-white"
              >
                {area}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Vehicle Type Picker (Reference #1) */}
      <section className="mx-auto max-w-7xl px-4 pt-7 sm:px-6 lg:pt-10">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0B0B0D] sm:text-xl">
              Your Vehicle Type
            </h2>
            <p className="text-sm text-zinc-500">
              Switch between Car and Motorcycle to update live rates below.
            </p>
          </div>
        </div>

        <div className="mt-3.5 grid max-w-lg grid-cols-2 gap-3.5">
          <button
            type="button"
            onClick={() => setVehicleType("CAR")}
            aria-pressed={vehicleType === "CAR"}
            className={`group relative flex cursor-pointer flex-col items-center rounded-2xl border-2 bg-white p-4 text-center transition ${
              vehicleType === "CAR"
                ? "border-[#FE181A] bg-[#FFF1F1]/40 shadow-sm"
                : "border-zinc-200 hover:border-zinc-300"
            }`}
          >
            {vehicleType === "CAR" && (
              <span className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#FE181A] text-white">
                <Check className="h-3.5 w-3.5 stroke-[3]" />
              </span>
            )}
            <img
              src="/images/vehicle-car.webp"
              alt="Car"
              className="h-20 w-28 object-contain transition-transform duration-200 group-hover:scale-105"
            />
            <span className="mt-1.5 font-display text-sm font-bold text-[#0B0B0D]">
              Car / Sedan
            </span>
          </button>

          <button
            type="button"
            onClick={() => setVehicleType("MOTORCYCLE")}
            aria-pressed={vehicleType === "MOTORCYCLE"}
            className={`group relative flex cursor-pointer flex-col items-center rounded-2xl border-2 bg-white p-4 text-center transition ${
              vehicleType === "MOTORCYCLE"
                ? "border-[#FE181A] bg-[#FFF1F1]/40 shadow-sm"
                : "border-zinc-200 hover:border-zinc-300"
            }`}
          >
            {vehicleType === "MOTORCYCLE" && (
              <span className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#FE181A] text-white">
                <Check className="h-3.5 w-3.5 stroke-[3]" />
              </span>
            )}
            <img
              src="/images/vehicle-motorcycle.webp"
              alt="Motorcycle"
              className="h-20 w-28 object-contain transition-transform duration-200 group-hover:scale-105"
            />
            <span className="mt-1.5 font-display text-sm font-bold text-[#0B0B0D]">
              Motorcycle
            </span>
          </button>
        </div>
      </section>

      {/* Featured / Nearby Parking Lots */}
      <section
        className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10"
        aria-roledescription="carousel"
        aria-label="Available parking lots"
      >
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-[#0B0B0D] sm:text-2xl">
              {userCoords ? "Nearest parking right now" : "Available parking right now"}
            </h2>
            <p className="mt-1 text-sm text-zinc-600 sm:text-base">
              Live slot availability for {vehicleType === "MOTORCYCLE" ? "motorcycles" : "cars"} across partner lots.
            </p>
          </div>

          <div className="flex items-center gap-2">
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
              className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-4 text-sm font-bold text-[#0B0B0D] transition hover:border-[#FE181A] hover:text-[#D91012]"
            >
              <span>View all on map</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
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
                    className={`text-xs font-bold ${
                      lot.availableSlots > 0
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
                    className={`absolute right-3 top-3 rounded-full border px-2.5 py-1 text-[11px] font-bold shadow-sm ${
                      lot.availableSlots > 0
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

      {/* 3-Step Guide + Demo Callout */}
      <section className="border-t border-zinc-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#0B0B0D]">
            How SanPark works
          </h2>
          <p className="mt-1 text-base text-zinc-600">
            Designed so any driver can lock a parking slot in under a minute.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-zinc-200 bg-[#F5F5F7] p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B0B0D] font-display text-lg font-extrabold text-[#FE181A]">
                1
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-[#0B0B0D]">
                Pick a parking area
              </h3>
              <p className="mt-1.5 text-sm text-zinc-600">
                Browse the interactive map or list to check exact hourly rates, live open slots, and covered options near your destination.
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-[#F5F5F7] p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B0B0D] font-display text-lg font-extrabold text-[#FE181A]">
                2
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-[#0B0B0D]">
                Select time & plate
              </h3>
              <p className="mt-1.5 text-sm text-zinc-600">
                Tap your arrival date, time, and duration. See your exact upfront total with zero hidden booking fees.
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-[#F5F5F7] p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B0B0D] text-[#FE181A]">
                <QrCode className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-[#0B0B0D]">
                Pay & scan your pass
              </h3>
              <p className="mt-1.5 text-sm text-zinc-600">
                Pay via GCash, Maya, QR Ph, or Card and show your live countdown pass & QR code at the entrance gate.
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#0B0B0D] p-6 text-white sm:p-7">
            <div className="flex items-start gap-3.5">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[#FE181A]" />
              <div>
                <h3 className="font-display text-lg font-bold text-white">
                  Evaluating the driver or establishment admin flow?
                </h3>
                <p className="mt-0.5 text-sm text-zinc-300 sm:text-base">
                  Use the one-click Demo Driver or Demo Admin login to test reservations, payments, and gate check-in.
                </p>
              </div>
            </div>
            <Link
              href="/login"
              className="inline-flex min-h-[46px] items-center justify-center rounded-full bg-[#FE181A] px-6 py-2.5 text-sm font-bold text-white shadow-[0_6px_18px_rgba(254,24,26,0.38)] transition hover:bg-[#D91012]"
            >
              Open Demo Login
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
