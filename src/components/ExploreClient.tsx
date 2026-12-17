"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bike,
  Car,
  List,
  Map as MapIcon,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Umbrella,
  X,
} from "lucide-react";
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
  initialQuery: string;
  initialArea: string;
  initialDate: string;
  initialTime: string;
  initialHours: number;
  initialVehicleType: "CAR" | "MOTORCYCLE";
  initialView: "list" | "map";
  areas: string[];
}

export function ExploreClient({
  initialLots,
  initialQuery,
  initialArea,
  initialDate,
  initialTime,
  initialHours,
  initialVehicleType,
  initialView,
  areas,
}: ExploreClientProps) {
  const searchParams = useSearchParams();
  const filterDialogRef = useRef<HTMLDialogElement>(null);

  const [lots, setLots] = useState<ExploreLot[]>(initialLots);
  const [loading, setLoading] = useState(false);

  const [query, setQuery] = useState(initialQuery);
  const [area, setArea] = useState(initialArea || "All");
  const [date, setDate] = useState(initialDate);
  const [time, setTime] = useState(initialTime);
  const [hours, setHours] = useState(String(initialHours));
  const [coveredOnly, setCoveredOnly] = useState(false);
  const [vehicleType, setVehicleType] = useState<"CAR" | "MOTORCYCLE">(
    initialVehicleType,
  );
  const [sort, setSort] = useState<"price" | "slots">("price");

  const [selectedId, setSelectedId] = useState<string | null>(
    initialLots[0]?.id ?? null,
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const viewParam = searchParams.get("view");
  const derivedView: "list" | "map" =
    viewParam === "map" ? "map" : viewParam === null ? initialView : "list";
  const [manualView, setManualView] = useState<{
    param: string | null;
    view: "list" | "map";
  } | null>(null);
  const mobileView: "list" | "map" =
    manualView && manualView.param === viewParam ? manualView.view : derivedView;

  // Safari fallback for closedby="any" on the mobile filter sheet
  useEffect(() => {
    const dialog = filterDialogRef.current;
    if (!dialog) return;
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        );
      };
      const onDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e)) {
          dialog.close();
        }
        pressedOutside = false;
      };
      dialog.addEventListener("pointerdown", onDown);
      dialog.addEventListener("pointerup", onUp);
      return () => {
        dialog.removeEventListener("pointerdown", onDown);
        dialog.removeEventListener("pointerup", onUp);
      };
    }
  }, []);

  const activeFilterCount =
    (area !== "All" ? 1 : 0) +
    (coveredOnly ? 1 : 0) +
    (vehicleType === "MOTORCYCLE" ? 1 : 0) +
    (sort !== "price" ? 1 : 0);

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
        const nextLots: ExploreLot[] = data.establishments ?? [];
        setLots(nextLots);
        if (nextLots.length > 0 && !nextLots.some((l) => l.id === selectedId)) {
          setSelectedId(nextLots[0].id);
        }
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
  }, [query, area, coveredOnly, vehicleType, sort, date, time, hours, selectedId]);

  function resetAllFilters() {
    setQuery("");
    setArea("All");
    setCoveredOnly(false);
    setVehicleType("CAR");
    setSort("price");
  }

  return (
    <div className="flex flex-1 flex-col">
      {/* Compact Mobile Top Bar (< lg) */}
      <div className="border-b border-zinc-200 bg-white px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2">
          <div className="flex min-h-[44px] flex-1 items-center gap-2 rounded-xl border border-zinc-300 bg-[#F5F5F7] px-3 focus-within:border-[#FE181A] focus-within:bg-white">
            <Search className="h-4 w-4 shrink-0 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search lot, area, or street..."
              aria-label="Filter parking lots by name or street"
              className="w-full bg-transparent text-sm text-[#0B0B0D] placeholder:text-zinc-400 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="text-zinc-400 hover:text-[#0B0B0D]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => filterDialogRef.current?.showModal()}
            className="relative inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 text-sm font-semibold text-[#0B0B0D] hover:border-[#FE181A]"
          >
            <SlidersHorizontal className="h-4 w-4 text-[#FE181A]" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FE181A] px-1 text-[11px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() =>
                setVehicleType((v) => (v === "CAR" ? "MOTORCYCLE" : "CAR"))
              }
              className={`inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition ${
                vehicleType === "MOTORCYCLE"
                  ? "border-[#FE181A] bg-[#FFF1F1] text-[#D91012]"
                  : "border-zinc-300 bg-white text-zinc-700"
              }`}
            >
              {vehicleType === "MOTORCYCLE" ? (
                <Bike className="h-3.5 w-3.5" />
              ) : (
                <Car className="h-3.5 w-3.5" />
              )}
              <span>{vehicleType === "MOTORCYCLE" ? "Motorcycle" : "Car"}</span>
            </button>

            <button
              type="button"
              onClick={() => setCoveredOnly((c) => !c)}
              className={`inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-full border px-3 text-xs font-bold transition ${
                coveredOnly
                  ? "border-[#FE181A] bg-[#FFF1F1] text-[#D91012]"
                  : "border-zinc-300 bg-white text-zinc-700"
              }`}
            >
              <Umbrella className="h-3.5 w-3.5" />
              <span>Covered</span>
            </button>
          </div>

          <div className="flex shrink-0 items-center rounded-full border border-zinc-200 bg-[#F5F5F7] p-0.5">
            <button
              type="button"
              onClick={() => setManualView({ param: viewParam, view: "list" })}
              className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-full px-3 text-xs font-bold transition ${
                mobileView === "list"
                  ? "bg-[#0B0B0D] text-white"
                  : "text-zinc-600"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>List</span>
            </button>
            <button
              type="button"
              onClick={() => setManualView({ param: viewParam, view: "map" })}
              className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-full px-3 text-xs font-bold transition ${
                mobileView === "map"
                  ? "bg-[#FE181A] text-white"
                  : "text-zinc-600"
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span>Map</span>
            </button>
          </div>
        </div>
      </div>

      {/* Desktop Full Filter Bar (lg+) */}
      <div className="hidden border-b border-zinc-200 bg-white px-6 py-4 lg:block">
        <div className="mx-auto flex max-w-7xl flex-col gap-3">
          <div className="grid grid-cols-6 gap-3">
            <div className="col-span-2 flex min-h-[44px] items-center gap-2 rounded-xl border border-zinc-300 bg-[#F5F5F7] px-3.5 focus-within:border-[#FE181A] focus-within:bg-white">
              <Search className="h-4 w-4 shrink-0 text-zinc-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter lot name, area, or street..."
                aria-label="Filter parking lots by name or street"
                className="w-full bg-transparent text-sm text-[#0B0B0D] placeholder:text-zinc-400 focus:outline-none"
              />
            </div>

            <select
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 text-sm font-medium text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
              aria-label="Filter by area"
            >
              <option value="All">All Areas</option>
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
              className="min-h-[44px] rounded-xl border border-zinc-300 px-3 text-sm font-medium text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
              aria-label="Parking date"
            />

            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="min-h-[44px] rounded-xl border border-zinc-300 px-3 text-sm font-medium text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
              aria-label="Arrival time"
            />

            <select
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 text-sm font-medium text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
              aria-label="Parking duration"
            >
              {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((h) => (
                <option key={h} value={h}>
                  {h} hour{h > 1 ? "s" : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-full border border-zinc-200 bg-[#F5F5F7] p-0.5">
                <button
                  type="button"
                  onClick={() => setVehicleType("CAR")}
                  className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full px-4 text-xs font-bold transition ${
                    vehicleType === "CAR"
                      ? "bg-[#FE181A] text-white shadow-sm"
                      : "text-zinc-700 hover:text-[#0B0B0D]"
                  }`}
                >
                  <Car className="h-3.5 w-3.5" />
                  <span>Car</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVehicleType("MOTORCYCLE")}
                  className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full px-4 text-xs font-bold transition ${
                    vehicleType === "MOTORCYCLE"
                      ? "bg-[#FE181A] text-white shadow-sm"
                      : "text-zinc-700 hover:text-[#0B0B0D]"
                  }`}
                >
                  <Bike className="h-3.5 w-3.5" />
                  <span>Motorcycle</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setCoveredOnly((c) => !c)}
                className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border px-4 text-xs font-bold transition ${
                  coveredOnly
                    ? "border-[#FE181A] bg-[#FFF1F1] text-[#D91012]"
                    : "border-zinc-300 bg-white text-zinc-700 hover:border-zinc-400"
                }`}
              >
                <Umbrella className="h-3.5 w-3.5" />
                <span>Covered Only</span>
              </button>

              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as "price" | "slots")}
                className="min-h-[38px] rounded-full border border-zinc-300 bg-white px-4 text-xs font-bold text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
                aria-label="Sort parking lots"
              >
                <option value="price">Sort: Lowest Price</option>
                <option value="slots">Sort: Most Open Slots</option>
              </select>
            </div>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="cursor-pointer text-xs font-bold text-[#D91012] hover:underline"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Split Screen Workspace */}
      <div className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-6 px-4 py-5 sm:px-6 lg:grid-cols-12">
        {/* Left List */}
        <div
          className={`lg:col-span-6 space-y-4 ${
            mobileView === "map" ? "hidden lg:block" : "block"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-zinc-500">
            <span>
              {loading
                ? "Updating availability..."
                : `${lots.length} parking lot${lots.length === 1 ? "" : "s"} found`}
            </span>
            <span className="font-mono tabular-nums">
              {hours} hr{Number(hours) > 1 ? "s" : ""} window
            </span>
          </div>

          {lots.length === 0 ? (
            <div className="rounded-3xl border border-zinc-200 bg-white p-8 text-center shadow-sm">
              <p className="font-display text-lg font-bold text-[#0B0B0D]">
                No matching parking lots
              </p>
              <p className="mt-1 text-sm text-zinc-600">
                Try clearing the covered-only filter or choosing another area.
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center rounded-full bg-[#FE181A] px-6 py-2 text-sm font-bold text-white hover:bg-[#D91012]"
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
                  className={`cursor-pointer overflow-hidden rounded-3xl border bg-white p-4 transition sm:p-5 ${
                    isSelected
                      ? "border-[#FE181A] ring-2 ring-[#FE181A]/20 shadow-md"
                      : "border-zinc-200 hover:border-zinc-300 shadow-sm"
                  }`}
                >
                  <div className="flex flex-col gap-4 sm:flex-row">
                    <img
                      src={lot.imageUrl}
                      alt={lot.name}
                      className="h-36 w-full shrink-0 rounded-2xl border border-zinc-100 bg-[#F4F4F6] object-cover sm:h-32 sm:w-44"
                    />
                    <div className="flex flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#D91012]">
                            {lot.area}
                          </span>
                          <h3 className="font-display text-lg font-bold text-[#0B0B0D]">
                            {lot.name}
                          </h3>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono text-lg font-bold tabular-nums text-[#0B0B0D]">
                            {formatPeso(rate)}
                            <span className="font-sans text-xs font-normal text-zinc-500">
                              /hr
                            </span>
                          </p>
                          <p className="font-mono text-xs tabular-nums text-zinc-500">
                            {formatPeso(estimatedTotal)} est.
                          </p>
                        </div>
                      </div>

                      <p className="mt-1 text-sm text-zinc-600">
                        {lot.address}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs font-medium">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 font-bold ${
                            lot.availableSlots > 0
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-zinc-300 bg-zinc-100 text-zinc-600"
                          }`}
                        >
                          {lot.availableSlots > 0
                            ? `${lot.availableSlots} of ${lot.totalSlots} open`
                            : "Full"}
                        </span>
                        {lot.isCovered && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-2.5 py-0.5 text-zinc-700">
                            <Umbrella className="h-3 w-3 text-[#FE181A]" />
                            Covered
                          </span>
                        )}
                        {lot.hasCctv && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-2.5 py-0.5 text-zinc-700">
                            <ShieldCheck className="h-3 w-3 text-[#FE181A]" />
                            CCTV
                          </span>
                        )}
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3">
                        <span className="text-xs font-medium text-zinc-500">
                          {lot.openTime} – {lot.closeTime}
                        </span>
                        <Link
                          href={`/parking/${lot.slug}?${searchParamsString}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex min-h-[40px] items-center rounded-full bg-[#FE181A] px-5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#D91012]"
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
          className={`lg:col-span-6 lg:sticky lg:top-20 lg:h-[calc(100vh-128px)] ${
            mobileView === "list"
              ? "hidden lg:block"
              : "block h-[calc(100dvh-230px)] min-h-[460px]"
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

      {/* Mobile Native Modal Filter Sheet */}
      <dialog
        ref={filterDialogRef}
        aria-labelledby="explore-filters-title"
        {...({ closedby: "any" } as Record<string, string>)}
        className="fixed inset-x-0 bottom-0 top-auto m-0 w-full max-w-none rounded-t-3xl bg-white p-6 pb-8 text-[#0B0B0D] shadow-2xl open:flex open:flex-col"
      >
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-zinc-200" />
        <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
          <h1
            id="explore-filters-title"
            className="font-display text-lg font-bold text-[#0B0B0D]"
          >
            Filter Parking Lots
          </h1>
          <button
            type="button"
            onClick={() => filterDialogRef.current?.close()}
            aria-label="Close filters"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-zinc-200 text-zinc-600 hover:bg-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
              Area
            </span>
            <select
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="min-h-[46px] rounded-xl border border-zinc-300 bg-white px-3 text-base text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
            >
              <option value="All">All Areas</option>
              {areas.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Date
              </span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[46px] rounded-xl border border-zinc-300 px-3 text-sm text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Arrival Time
              </span>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="min-h-[46px] rounded-xl border border-zinc-300 px-3 text-sm text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Duration
              </span>
              <select
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                className="min-h-[46px] rounded-xl border border-zinc-300 bg-white px-3 text-sm text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
              >
                {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((h) => (
                  <option key={h} value={h}>
                    {h} hour{h > 1 ? "s" : ""}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Sort By
              </span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as "price" | "slots")}
                className="min-h-[46px] rounded-xl border border-zinc-300 bg-white px-3 text-sm text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
              >
                <option value="price">Lowest Price</option>
                <option value="slots">Most Open Slots</option>
              </select>
            </label>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={resetAllFilters}
              className="min-h-[48px] flex-1 cursor-pointer rounded-full border border-zinc-300 bg-white text-sm font-bold text-[#0B0B0D]"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => filterDialogRef.current?.close()}
              className="min-h-[48px] flex-1 cursor-pointer rounded-full bg-[#FE181A] text-sm font-bold text-white shadow-sm hover:bg-[#D91012]"
            >
              Show {lots.length} Lots
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
