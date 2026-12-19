"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Car,
  ExternalLink,
  MapPin,
  QrCode,
  Search,
  SlidersHorizontal,
  Tag,
  X,
} from "lucide-react";
import {
  calculateOpenTimeBilling,
  formatPeso,
  formatTimeRange,
  getGoogleMapsDirectionsUrl,
} from "@/lib/format";
import { syncOfflinePassesFromList } from "@/lib/offline-passes";

export type LotTagKey = "covered" | "cctv" | "pwd" | "moto";

const LOT_TAG_DEFS: { key: LotTagKey; label: string }[] = [
  { key: "covered", label: "Covered" },
  { key: "cctv", label: "CCTV" },
  { key: "pwd", label: "PWD Access" },
  { key: "moto", label: "Motorcycle" },
];

export interface BookingSummaryItem {
  id: string;
  referenceCode: string;
  plateNumber: string;
  vehicleType: string;
  startTime: string;
  endTime: string | null;
  hours: number;
  isOpenTime?: boolean;
  hourlyRateApplied?: number;
  depositAmount?: number;
  totalAmount: number;
  status: string;
  establishment: {
    id: string;
    slug: string;
    name: string;
    area: string;
    address: string;
    lat: number;
    lng: number;
    isCovered: boolean;
    supportsMotorcycle: boolean;
    hasCctv: boolean;
    hasPwdAccess: boolean;
  };
  payment: {
    status: string;
    method: string | null;
  } | null;
}

const STATUS_STYLES: Record<string, string> = {
  CONFIRMED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CHECKED_IN: "bg-emerald-100 text-emerald-800 border-emerald-300",
  COMPLETED: "bg-zinc-100 text-zinc-700 border-zinc-300",
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  CANCELLED: "bg-zinc-100 text-zinc-600 border-zinc-200",
  EXPIRED: "bg-zinc-200 text-zinc-700 border-zinc-300",
};

type TabKey = "active" | "all" | "cancelled" | "expired";
type DateFilterKey = "ALL" | "TODAY" | "NEXT_7_DAYS" | "CUSTOM";
type VehicleFilterKey = "ALL" | "CAR" | "MOTORCYCLE";

function getSafeHours(b: BookingSummaryItem): number {
  if (Number.isFinite(b.hours) && b.hours >= 0.5) {
    return b.hours;
  }
  if (!b.endTime) {
    return 1;
  }
  const diffMs =
    new Date(b.endTime).getTime() - new Date(b.startTime).getTime();
  return Math.max(0.5, Math.round((diffMs / 3600000) * 2) / 2);
}

function getManilaDateStr(dateInput: Date | string): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function getEstablishmentTags(
  est: BookingSummaryItem["establishment"],
): { key: LotTagKey; label: string }[] {
  const tags: { key: LotTagKey; label: string }[] = [];
  if (est.isCovered) tags.push({ key: "covered", label: "Covered" });
  if (est.hasCctv) tags.push({ key: "cctv", label: "CCTV" });
  if (est.hasPwdAccess) tags.push({ key: "pwd", label: "PWD Access" });
  if (est.supportsMotorcycle) tags.push({ key: "moto", label: "Motorcycle" });
  return tags;
}

function hasTag(
  est: BookingSummaryItem["establishment"],
  tag: LotTagKey,
): boolean {
  if (tag === "covered") return est.isCovered;
  if (tag === "cctv") return est.hasCctv;
  if (tag === "pwd") return est.hasPwdAccess;
  if (tag === "moto") return est.supportsMotorcycle;
  return false;
}

export function BookingsListClient({
  bookings,
}: {
  bookings: BookingSummaryItem[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("active");
  const [activeScope, setActiveScope] = useState<"both" | "current" | "upcoming">("both");
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState<DateFilterKey>("ALL");
  const [customDate, setCustomDate] = useState(() => getManilaDateStr(new Date()));
  const [vehicleFilter, setVehicleFilter] = useState<VehicleFilterKey>("ALL");
  const [selectedTag, setSelectedTag] = useState<LotTagKey | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  useEffect(() => {
    void syncOfflinePassesFromList(
      bookings.map((b) => ({
        id: b.id,
        referenceCode: b.referenceCode,
        plateNumber: b.plateNumber,
        vehicleType: b.vehicleType,
        status: b.status,
        startTime: b.startTime,
        endTime: b.endTime,
        isOpenTime: b.isOpenTime,
        establishmentName: b.establishment.name,
        establishmentArea: b.establishment.area,
        establishmentAddress: b.establishment.address,
      })),
      { authoritative: true },
    );
  }, [bookings]);

  const nowMs = Date.now();
  const todayManila = getManilaDateStr(new Date(nowMs));

  const {
    pendingList,
    activeCurrentList,
    upcomingPaidList,
    cancelledList,
    expiredList,
  } = useMemo(() => {
    const pending: BookingSummaryItem[] = [];
    const activeCurrent: BookingSummaryItem[] = [];
    const upcomingPaid: BookingSummaryItem[] = [];
    const cancelled: BookingSummaryItem[] = [];
    const expired: BookingSummaryItem[] = [];

    for (const b of bookings) {
      const startMs = new Date(b.startTime).getTime();
      const endMs = b.endTime
        ? new Date(b.endTime).getTime()
        : Number.MAX_SAFE_INTEGER;

      if (b.status === "CANCELLED") {
        cancelled.push(b);
      } else if (b.status === "EXPIRED") {
        expired.push(b);
      } else if (b.status === "PENDING") {
        // Keep server order (createdAt desc) so the most recently created hold is first
        pending.push(b);
      } else if (
        b.status === "CHECKED_IN" ||
        (b.status === "CONFIRMED" &&
          startMs <= nowMs &&
          (b.isOpenTime || endMs > nowMs))
      ) {
        activeCurrent.push(b);
      } else if (b.status === "CONFIRMED" || b.status === "COMPLETED") {
        upcomingPaid.push(b);
      }
    }

    // Active / Current: checked-in / ongoing first, most recent start time first
    activeCurrent.sort((a, b) => {
      const aChecked = a.status === "CHECKED_IN" ? 0 : 1;
      const bChecked = b.status === "CHECKED_IN" ? 0 : 1;
      if (aChecked !== bChecked) return aChecked - bChecked;
      return new Date(b.startTime).getTime() - new Date(a.startTime).getTime();
    });

    // Upcoming (already paid): soonest first
    upcomingPaid.sort(
      (a, b) =>
        new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
    );

    return {
      pendingList: pending,
      activeCurrentList: activeCurrent,
      upcomingPaidList: upcomingPaid,
      cancelledList: cancelled,
      expiredList: expired,
    };
  }, [bookings, nowMs]);

  const applyFilters = (items: BookingSummaryItem[]) => {
    const q = searchQuery.trim().toLowerCase();
    const sevenDaysMs = nowMs + 7 * 24 * 60 * 60 * 1000;

    return items.filter((b) => {
      if (selectedTag && !hasTag(b.establishment, selectedTag)) {
        return false;
      }
      if (vehicleFilter !== "ALL" && b.vehicleType !== vehicleFilter) {
        return false;
      }
      if (q) {
        const haystack =
          `${b.establishment.name} ${b.establishment.area} ${b.referenceCode} ${b.plateNumber}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (dateFilter !== "ALL") {
        const bookingDate = getManilaDateStr(b.startTime);
        if (dateFilter === "TODAY" && bookingDate !== todayManila) {
          return false;
        }
        if (dateFilter === "NEXT_7_DAYS") {
          const startMs = new Date(b.startTime).getTime();
          if (startMs < nowMs - 24 * 60 * 60 * 1000 || startMs > sevenDaysMs) {
            return false;
          }
        }
        if (dateFilter === "CUSTOM" && customDate && bookingDate !== customDate) {
          return false;
        }
      }
      return true;
    });
  };

  const filteredPending = applyFilters(pendingList);
  const filteredCurrent = applyFilters(activeCurrentList);
  const filteredUpcoming = applyFilters(upcomingPaidList);
  const filteredCancelled = applyFilters(cancelledList);
  const filteredExpired = applyFilters(expiredList);

  const activeFilterCount =
    (dateFilter !== "ALL" ? 1 : 0) +
    (vehicleFilter !== "ALL" ? 1 : 0) +
    (selectedTag !== null ? 1 : 0);

  const hasActiveFilters = Boolean(searchQuery.trim()) || activeFilterCount > 0;

  function clearAllFilters() {
    setSearchQuery("");
    setDateFilter("ALL");
    setVehicleFilter("ALL");
    setSelectedTag(null);
  }

  const tabs: { key: TabKey; label: string; count: number }[] = [
    { key: "all", label: "All", count: bookings.length },
    {
      key: "active",
      label: "Active",
      count:
        pendingList.length + activeCurrentList.length + upcomingPaidList.length,
    },
    { key: "cancelled", label: "Cancelled", count: cancelledList.length },
    { key: "expired", label: "Expired", count: expiredList.length },
  ];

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

  function renderBookingCard(b: BookingSummaryItem) {
    const safeHours = getSafeHours(b);
    const tags = getEstablishmentTags(b.establishment);
    const isCheckedIn = b.status === "CHECKED_IN";
    const isPending = b.status === "PENDING";

    return (
      <article
        key={b.id}
        className={`flex flex-col justify-between overflow-hidden rounded-2xl border bg-white p-5 shadow-xs transition hover:border-zinc-300 sm:p-6 ${isCheckedIn
          ? "border-emerald-200 ring-1 ring-emerald-500/15"
          : isPending
            ? "border-amber-200 ring-1 ring-amber-500/15"
            : "border-zinc-200"
          }`}
      >
        <div>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-[#0B0B0D] px-2.5 py-0.5 font-mono text-[11px] font-bold tracking-wider text-white">
                  {b.referenceCode}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${STATUS_STYLES[b.status] ??
                    "border-zinc-200 bg-zinc-100 text-zinc-700"
                    }`}
                >
                  {b.status.replace("_", " ")}
                </span>
                {b.isOpenTime && (
                  <span className="rounded-full bg-[#0B0B0D] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                    Open Time
                  </span>
                )}
                <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-600">
                  {b.establishment.area}
                </span>
              </div>
              <h3 className="mt-3 truncate font-display text-base font-extrabold text-[#0B0B0D] sm:text-lg">
                {b.establishment.name}
              </h3>
              <p className="mt-1 flex items-start gap-1.5 text-xs text-zinc-500">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FE181A]" />
                <span>{b.establishment.address}</span>
              </p>
            </div>

            <div className="shrink-0 text-right">
              <p className="font-mono text-lg font-extrabold tabular-nums text-[#0B0B0D] sm:text-xl">
                {formatPeso(b.totalAmount)}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-zinc-500">
                {b.isOpenTime && b.status !== "COMPLETED"
                  ? "1h deposit"
                  : `${safeHours} hr${safeHours > 1 ? "s" : ""}`}{" "}
                ·{" "}
                {b.payment?.status === "PAID"
                  ? b.payment.method
                    ? b.payment.method
                    : "Paid"
                  : "Pending"}
              </p>
            </div>
          </div>

          {/* Clickable Parking Lot Tags */}
          {tags.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {tags.map((t) => {
                const isSelected = selectedTag === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setSelectedTag(isSelected ? null : t.key)}
                    aria-pressed={isSelected}
                    className={`inline-flex cursor-pointer items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${isSelected
                      ? "border-[#FE181A] bg-[#FE181A] text-white"
                      : "border-zinc-200/90 bg-zinc-50 text-zinc-600 hover:border-zinc-400 hover:text-[#0B0B0D]"
                      }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <div className="mt-4 flex flex-col gap-2 border-t border-dashed border-zinc-200 pt-3.5 text-xs text-zinc-700 sm:flex-row sm:items-center sm:justify-between">
            <span className="inline-flex flex-wrap items-center gap-1.5 font-medium">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-[#FE181A]" />
              {formatTimeRange(
                b.startTime,
                b.isOpenTime && b.status !== "COMPLETED" ? null : b.endTime,
              )}
              {b.isOpenTime && b.status === "CHECKED_IN" && b.hourlyRateApplied ? (
                <span className="ml-1 rounded-full bg-[#0B0B0D] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                  Est.{" "}
                  {formatPeso(
                    calculateOpenTimeBilling(
                      b.startTime,
                      new Date(nowMs),
                      b.hourlyRateApplied,
                      b.depositAmount ?? b.hourlyRateApplied,
                    ).totalAmount,
                  )}
                </span>
              ) : null}
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase">
              <Car className="h-3.5 w-3.5 shrink-0 text-[#FE181A]" />
              {b.vehicleType} · {b.plateNumber}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            {b.status === "PENDING" ? (
              <Link
                href={`/checkout/${b.id}`}
                className="inline-flex min-h-[42px] min-w-[165px] flex-1 items-center justify-center whitespace-nowrap rounded-full bg-[#FE181A] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#D91012]"
              >
                Complete Payment →
              </Link>
            ) : (
              <Link
                href={`/bookings/${b.id}`}
                className="inline-flex min-h-[42px] min-w-[140px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#FE181A] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#D91012]"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>View Pass</span>
              </Link>
            )}

            <a
              href={getGoogleMapsDirectionsUrl(
                b.establishment.lat,
                b.establishment.lng,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-zinc-200 bg-white px-4 py-2 text-xs font-bold text-[#0B0B0D] transition hover:border-[#FE181A]"
            >
              <span>Directions</span>
              <ExternalLink className="h-3 w-3" />
            </a>

            {(b.status === "PENDING" || b.status === "CONFIRMED") && (
              <button
                type="button"
                disabled={cancellingId === b.id}
                onClick={() => handleCancel(b.id)}
                className="inline-flex min-h-[42px] cursor-pointer items-center justify-center whitespace-nowrap rounded-full border border-zinc-300 bg-white px-4 py-2 text-xs font-bold text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-60"
              >
                {cancellingId === b.id ? "Cancelling..." : "Cancel"}
              </button>
            )}
          </div>
        </div>
      </article>
    );
  }

  function renderSectionHeader(
    title: string,
    subtitle: string,
    count: number,
  ) {
    return (
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#0B0B0D]">
            {title}
          </h2>
          <span className="rounded-full bg-zinc-200/80 px-2 py-0.5 font-mono text-xs font-bold text-zinc-700">
            {count}
          </span>
        </div>
        <p className="text-xs font-medium text-zinc-500">{subtitle}</p>
      </div>
    );
  }

  function renderEmptyState(message: string) {
    return (
      <div className="mt-6 rounded-3xl border border-zinc-200 bg-white p-10 text-center shadow-sm">
        <p className="font-display text-lg font-bold text-[#0B0B0D]">
          {message}
        </p>
        <p className="mt-1 text-base text-zinc-600">
          {hasActiveFilters
            ? "Try adjusting or clearing your filters to see more passes."
            : "Find an open parking space near your destination across the Philippines."}
        </p>
        {hasActiveFilters ? (
          <button
            type="button"
            onClick={clearAllFilters}
            className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-zinc-300 bg-white px-5 py-2 text-sm font-bold text-[#0B0B0D] hover:bg-zinc-50"
          >
            Clear all filters
          </button>
        ) : (
          <Link
            href="/explore"
            className="mt-5 inline-flex min-h-[48px] items-center rounded-full bg-[#FE181A] px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#D91012]"
          >
            Find Parking
          </Link>
        )}
      </div>
    );
  }

  return (
    <div>
      {/* Sleek Single-Bar Header: Tabs + Search + Filters Toggle */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-3 shadow-xs sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-xl bg-[#F5F5F7] p-1">
            {tabs.map((t) => {
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`min-h-[34px] cursor-pointer rounded-lg px-2.5 text-xs font-bold transition sm:px-3 sm:text-sm ${active
                      ? "bg-[#0B0B0D] text-white shadow-xs"
                      : "text-zinc-600 hover:text-[#0B0B0D]"
                    }`}
                >
                  {t.label}{" "}
                  <span
                    className={`ml-0.5 font-mono text-[11px] ${active ? "text-zinc-300" : "text-zinc-400"
                      }`}
                  >
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-1 items-center gap-2 lg:max-w-md">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search lot, ref, or plate…"
                aria-label="Search passes"
                className="min-h-[38px] w-full rounded-xl border border-zinc-200 bg-[#F5F5F7] pl-9 pr-3 text-sm font-medium text-[#0B0B0D] placeholder:text-zinc-400 focus:border-[#FE181A] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowFilters((prev) => !prev)}
              aria-expanded={showFilters || activeFilterCount > 0}
              className={`inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${showFilters || activeFilterCount > 0
                  ? "border-[#0B0B0D] bg-[#0B0B0D] text-white"
                  : "border-zinc-200 bg-[#F5F5F7] text-[#0B0B0D] hover:border-zinc-300"
                }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-[#FE181A] px-1.5 py-0.5 font-mono text-[10px] leading-none text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                aria-label="Reset filters"
                className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center rounded-xl bg-rose-50 px-2.5 text-xs font-bold text-[#D91012] transition hover:bg-rose-100"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Date, Vehicle & Tag Filters */}
        {(showFilters || activeFilterCount > 0) && (
          <div className="mt-3 space-y-3 border-t border-zinc-100 pt-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 shrink-0 text-zinc-400" />
                <select
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value as DateFilterKey)}
                  aria-label="Filter by date"
                  className="min-h-[38px] flex-1 cursor-pointer rounded-xl border border-zinc-200 bg-[#F5F5F7] px-3 text-xs font-semibold text-[#0B0B0D] focus:border-[#FE181A] focus:bg-white focus:outline-none sm:text-sm"
                >
                  <option value="ALL">All dates</option>
                  <option value="TODAY">Today</option>
                  <option value="NEXT_7_DAYS">Next 7 days</option>
                  <option value="CUSTOM">Pick a date…</option>
                </select>
                {dateFilter === "CUSTOM" && (
                  <input
                    type="date"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    aria-label="Custom date"
                    className="min-h-[38px] rounded-xl border border-zinc-200 bg-[#F5F5F7] px-2.5 text-xs font-medium text-[#0B0B0D] focus:border-[#FE181A] focus:bg-white focus:outline-none sm:text-sm"
                  />
                )}
              </div>

              <div className="flex items-center gap-2">
                <Car className="h-4 w-4 shrink-0 text-zinc-400" />
                <select
                  value={vehicleFilter}
                  onChange={(e) =>
                    setVehicleFilter(e.target.value as VehicleFilterKey)
                  }
                  aria-label="Filter by vehicle type"
                  className="min-h-[38px] w-full cursor-pointer rounded-xl border border-zinc-200 bg-[#F5F5F7] px-3 text-xs font-semibold text-[#0B0B0D] focus:border-[#FE181A] focus:bg-white focus:outline-none sm:text-sm"
                >
                  <option value="ALL">All vehicles</option>
                  <option value="CAR">Car</option>
                  <option value="MOTORCYCLE">Motorcycle</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                <Tag className="h-3 w-3 text-[#FE181A]" />
                Tags
              </span>
              {LOT_TAG_DEFS.map((t) => {
                const active = selectedTag === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setSelectedTag(active ? null : t.key)}
                    aria-pressed={active}
                    className={`cursor-pointer rounded-full border px-2.5 py-0.5 text-xs font-semibold transition ${active
                        ? "border-[#FE181A] bg-[#FE181A] text-white shadow-xs"
                        : "border-zinc-200 bg-[#F5F5F7] text-zinc-700 hover:border-zinc-400"
                      }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Tab Content */}
      {tab === "active" &&
        (filteredPending.length +
          filteredCurrent.length +
          filteredUpcoming.length ===
          0 ? (
          renderEmptyState("No active or upcoming passes")
        ) : (
          <div className="mt-5 space-y-6">
            {filteredPending.length > 0 && (
              <section>
                {renderSectionHeader(
                  "Pending Payment",
                  "Complete payment before your hold expires",
                  filteredPending.length,
                )}
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  {filteredPending.map(renderBookingCard)}
                </div>
              </section>
            )}

            {/* Pill shortcuts under Active tab */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="grid w-full grid-cols-3 gap-1 rounded-xl border border-zinc-200 bg-white p-1 shadow-xs sm:inline-flex sm:w-auto">
                {(
                  [
                    {
                      key: "both",
                      label: "All",
                      count: filteredCurrent.length + filteredUpcoming.length,
                    },
                    {
                      key: "current",
                      label: "Current",
                      count: filteredCurrent.length,
                      dotClass: "bg-emerald-500",
                    },
                    {
                      key: "upcoming",
                      label: "Upcoming",
                      count: filteredUpcoming.length,
                      dotClass: "bg-zinc-400",
                    },
                  ] as const
                ).map((pill) => {
                  const selected = activeScope === pill.key;
                  return (
                    <button
                      key={pill.key}
                      type="button"
                      onClick={() => setActiveScope(pill.key)}
                      aria-pressed={selected}
                      className={`inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition ${selected
                          ? "bg-[#0B0B0D] text-white shadow-xs"
                          : "text-zinc-600 hover:text-[#0B0B0D]"
                        }`}
                    >
                      {"dotClass" in pill && (
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${pill.dotClass}`}
                        />
                      )}
                      <span>{pill.label}</span>
                      <span
                        className={`font-mono text-[11px] ${selected ? "text-zinc-300" : "text-zinc-400"
                          }`}
                      >
                        {pill.count}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs font-medium text-zinc-500">
                {activeScope === "both"
                  ? "Ongoing passes & paid future reservations"
                  : activeScope === "current"
                    ? "Currently parked or ongoing right now"
                    : "Paid & reserved future slots"}
              </p>
            </div>

            {activeScope !== "upcoming" && filteredCurrent.length > 0 && (
              <section>
                {activeScope === "both" &&
                  renderSectionHeader(
                    "Active / Current",
                    "Currently parked or ongoing right now",
                    filteredCurrent.length,
                  )}
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  {filteredCurrent.map(renderBookingCard)}
                </div>
              </section>
            )}

            {activeScope !== "current" && filteredUpcoming.length > 0 && (
              <section>
                {activeScope === "both" &&
                  renderSectionHeader(
                    "Upcoming",
                    "Paid & reserved future slots",
                    filteredUpcoming.length,
                  )}
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  {filteredUpcoming.map(renderBookingCard)}
                </div>
              </section>
            )}

            {activeScope === "current" &&
              filteredCurrent.length === 0 &&
              renderEmptyState("No currently active passes")}

            {activeScope === "upcoming" &&
              filteredUpcoming.length === 0 &&
              renderEmptyState("No upcoming paid reservations")}
          </div>
        ))}

      {tab === "all" &&
        (filteredPending.length +
          filteredCurrent.length +
          filteredUpcoming.length +
          filteredCancelled.length +
          filteredExpired.length ===
          0 ? (
          renderEmptyState("No matching parking passes")
        ) : (
          <div className="mt-6 space-y-8">
            {filteredPending.length > 0 && (
              <section>
                {renderSectionHeader(
                  "Pending Payment",
                  "Complete payment before your hold expires",
                  filteredPending.length,
                )}
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  {filteredPending.map(renderBookingCard)}
                </div>
              </section>
            )}

            {filteredCurrent.length > 0 && (
              <section>
                {renderSectionHeader(
                  "Active / Current",
                  "Currently parked or ongoing right now",
                  filteredCurrent.length,
                )}
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  {filteredCurrent.map(renderBookingCard)}
                </div>
              </section>
            )}

            {filteredUpcoming.length > 0 && (
              <section>
                {renderSectionHeader(
                  "Upcoming",
                  "Paid & reserved future slots",
                  filteredUpcoming.length,
                )}
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  {filteredUpcoming.map(renderBookingCard)}
                </div>
              </section>
            )}

            {filteredCancelled.length > 0 && (
              <section>
                {renderSectionHeader(
                  "Cancelled",
                  "Cancelled reservations",
                  filteredCancelled.length,
                )}
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  {filteredCancelled.map(renderBookingCard)}
                </div>
              </section>
            )}

            {filteredExpired.length > 0 && (
              <section>
                {renderSectionHeader(
                  "Expired",
                  "Unpaid holds that timed out",
                  filteredExpired.length,
                )}
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  {filteredExpired.map(renderBookingCard)}
                </div>
              </section>
            )}
          </div>
        ))}

      {tab === "cancelled" &&
        (filteredCancelled.length === 0 ? (
          renderEmptyState("No cancelled bookings")
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            {filteredCancelled.map(renderBookingCard)}
          </div>
        ))}

      {tab === "expired" &&
        (filteredExpired.length === 0 ? (
          renderEmptyState("No expired bookings")
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            {filteredExpired.map(renderBookingCard)}
          </div>
        ))}
    </div>
  );
}
