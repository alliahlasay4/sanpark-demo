"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { List, Map as MapIcon, ShieldCheck, Umbrella } from "lucide-react";
import { formatPeso } from "@/lib/format";
import { MapEstablishment, ParkingMap } from "./ParkingMap";

export interface ExploreLot extends MapEstablishment {
  openTime: string;
  closeTime: string;
  supportsMotorcycle: boolean;
  hasCctv: boolean;
  hasPwdAccess: boolean;
  description: string;
  imageUrl: string;
}

interface ExploreClientProps {
  initialLots: ExploreLot[];
  initialArea: string;
  initialDate: string;
  initialTime: string;
  initialHours: number;
  areas: string[];
}

export function ExploreClient({
  initialLots,
  initialArea,
  initialDate,
  initialTime,
  initialHours,
  areas,
}: ExploreClientProps) {
  const [lots, setLots] = useState<ExploreLot[]>(initialLots);
  const [loading, setLoading] = useState(false);

  const [query, setQuery] = useState("");
  const [area, setArea] = useState(initialArea || "All");
  const [date, setDate] = useState(initialDate);
  const [time, setTime] = useState(initialTime);
  const [hours, setHours] = useState(String(initialHours));
  const [coveredOnly, setCoveredOnly] = useState(false);
  const [vehicleType, setVehicleType] = useState<"CAR" | "MOTORCYCLE">("CAR");
  const [sort, setSort] = useState<"price" | "slots">("price");

  const [selectedId, setSelectedId] = useState<string | null>(
    initialLots[0]?.id ?? null,
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<"list" | "map">("list");

  const searchParamsString = useMemo(() => {
    const p = new URLSearchParams();
    if (date) p.set("date", date);
    if (time) p.set("time", time);
    if (hours) p.set("hours", hours);
    if (vehicleType) p.set("vehicleType", vehicleType);
    return p.toString();
  }, [date, time, hours, vehicleType]);

  useEffect(() => {
    const controller = new AbortController();
    async function refreshLots() {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        if (area && area !== "All") params.set("area", area);
        if (coveredOnly) params.set("covered", "true");
        params.set("vehicleType", vehicleType);
        params.set("sort", sort);
        if (date) params.set("date", date);
        if (time) params.set("time", time);
        if (hours) params.set("hours", hours);

        const res = await fetch(`/api/establishments?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = await res.json();
        setLots(data.establishments ?? []);
      } catch {
        // Ignore aborted requests
      } finally {
        setLoading(false);
      }
    }

    const t = setTimeout(refreshLots, 180);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [query, area, coveredOnly, vehicleType, sort, date, time, hours]);

  return (
    <div className="flex flex-1 flex-col">
      {/* Filter & Time Bar */}
      <div className="border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-col gap-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter lot name or street..."
              className="min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none lg:col-span-2"
              aria-label="Filter parking lots by name or street"
            />

            <select
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
              aria-label="Filter by area"
            >
              <option value="All">All San Juan Areas</option>
              {areas.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
              aria-label="Parking date"
            />

            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
              aria-label="Arrival time"
            />

            <select
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
              aria-label="Parking duration"
            >
              {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((h) => (
                <option key={h} value={h}>
                  {h} hour{h > 1 ? "s" : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setVehicleType((v) => (v === "CAR" ? "MOTORCYCLE" : "CAR"))
                }
                className={`min-h-[40px] cursor-pointer rounded-full border px-4 text-sm font-semibold transition ${
                  vehicleType === "MOTORCYCLE"
                    ? "border-teal-700 bg-teal-50 text-teal-800"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {vehicleType === "MOTORCYCLE"
                  ? "Showing: Motorcycle Rates"
                  : "Vehicle: Car (Switch to Motorcycle)"}
              </button>

              <button
                type="button"
                onClick={() => setCoveredOnly((c) => !c)}
                className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition ${
                  coveredOnly
                    ? "border-teal-700 bg-teal-50 text-teal-800"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Umbrella className="h-4 w-4" />
                <span>Covered Only</span>
              </button>

              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as "price" | "slots")}
                className="min-h-[40px] rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 focus:border-teal-700 focus:outline-none"
                aria-label="Sort parking lots"
              >
                <option value="price">Sort: Lowest Price</option>
                <option value="slots">Sort: Most Open Slots</option>
              </select>
            </div>

            {/* Mobile Toggle */}
            <div className="flex lg:hidden items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileView("list")}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3.5 text-sm font-semibold ${
                  mobileView === "list"
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 bg-white text-slate-700"
                }`}
              >
                <List className="h-4 w-4" />
                <span>List ({lots.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileView("map")}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3.5 text-sm font-semibold ${
                  mobileView === "map"
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 bg-white text-slate-700"
                }`}
              >
                <MapIcon className="h-4 w-4" />
                <span>Map</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Split Screen Workspace */}
      <div className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        {/* Left List */}
        <div
          className={`lg:col-span-6 space-y-4 ${
            mobileView === "map" ? "hidden lg:block" : "block"
          }`}
        >
          <div className="flex items-center justify-between text-sm text-slate-600">
            <span>
              {loading
                ? "Updating availability..."
                : `${lots.length} parking lot${lots.length === 1 ? "" : "s"} found`}
            </span>
            <span>
              Window: {hours} hr{Number(hours) > 1 ? "s" : ""}
            </span>
          </div>

          {lots.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
              <p className="text-lg font-semibold text-slate-900">
                No matching parking lots
              </p>
              <p className="mt-1 text-base text-slate-600">
                Try clearing the covered-only filter or choosing another San Juan area.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setArea("All");
                  setCoveredOnly(false);
                }}
                className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                Reset filters
              </button>
            </div>
          ) : (
            lots.map((lot) => {
              const rate =
                vehicleType === "MOTORCYCLE"
                  ? lot.motorcycleRate
                  : lot.hourlyRate;
              const isSelected = lot.id === selectedId;
              const estimatedTotal = rate * (Number(hours) || 2);

              return (
                <div
                  key={lot.id}
                  onMouseEnter={() => setHoveredId(lot.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => setSelectedId(lot.id)}
                  className={`cursor-pointer overflow-hidden rounded-2xl border bg-white p-4 transition sm:p-5 ${
                    isSelected
                      ? "border-teal-700 ring-2 ring-teal-700/20"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="flex flex-col gap-4 sm:flex-row">
                    <img
                      src={lot.imageUrl}
                      alt={lot.name}
                      className="h-36 w-full shrink-0 rounded-xl border border-slate-100 object-cover sm:h-32 sm:w-44"
                    />
                    <div className="flex flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-xs font-semibold uppercase tracking-wide text-teal-700">
                            {lot.area}
                          </span>
                          <h3 className="text-lg font-bold text-slate-900">
                            {lot.name}
                          </h3>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-lg font-bold text-slate-900">
                            {formatPeso(rate)}
                            <span className="text-xs font-normal text-slate-500">
                              /hr
                            </span>
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatPeso(estimatedTotal)} est. total
                          </p>
                        </div>
                      </div>

                      <p className="mt-1 text-sm text-slate-600">
                        {lot.address}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-medium">
                        <span
                          className={`rounded-full px-2.5 py-1 font-semibold ${
                            lot.availableSlots > 0
                              ? "bg-teal-50 text-teal-800"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {lot.availableSlots > 0
                            ? `${lot.availableSlots} of ${lot.totalSlots} slots open`
                            : "Full for this time"}
                        </span>
                        {lot.isCovered && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
                            <Umbrella className="h-3.5 w-3.5 text-teal-700" />
                            Covered
                          </span>
                        )}
                        {lot.hasCctv && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
                            <ShieldCheck className="h-3.5 w-3.5 text-teal-700" />
                            CCTV
                          </span>
                        )}
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                        <span className="text-xs text-slate-500">
                          Hours: {lot.openTime} – {lot.closeTime}
                        </span>
                        <Link
                          href={`/parking/${lot.slug}?${searchParamsString}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex min-h-[42px] items-center rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                        >
                          Reserve Spot →
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Interactive Google Map */}
        <div
          className={`lg:col-span-6 lg:sticky lg:top-24 lg:h-[calc(100vh-140px)] ${
            mobileView === "list" ? "hidden lg:block" : "block h-[540px]"
          }`}
        >
          <ParkingMap
            establishments={lots}
            selectedId={selectedId}
            hoveredId={hoveredId}
            vehicleType={vehicleType}
            onSelect={(id) => setSelectedId(id)}
            searchParamsString={searchParamsString}
            showPlacesSearch={true}
          />
        </div>
      </div>
    </div>
  );
}
