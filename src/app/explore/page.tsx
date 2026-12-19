import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { PUBLIC_ESTABLISHMENT_WHERE } from "@/lib/platform";
import {
  getOccupiedSlotCounts,
  scheduleExpireStaleHolds,
} from "@/lib/availability";
import { buildWindowFromInputs, getDefaultBookingWindow } from "@/lib/format";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ExploreClient } from "@/components/ExploreClient";

export const dynamic = "force-dynamic";

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  scheduleExpireStaleHolds();
  const sp = await searchParams;
  const defaults = getDefaultBookingWindow();

  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const area = typeof sp.area === "string" ? sp.area : "All";
  const dateStr = typeof sp.date === "string" ? sp.date : defaults.dateStr;
  const timeStr = typeof sp.time === "string" ? sp.time : defaults.startHourStr;
  const hoursVal =
    typeof sp.hours === "string" ? Number(sp.hours) || defaults.hours : defaults.hours;
  const vehicleType: "CAR" | "MOTORCYCLE" =
    sp.vehicleType === "MOTORCYCLE" ? "MOTORCYCLE" : "CAR";
  const initialView: "list" | "map" = sp.view === "map" ? "map" : "list";

  const { startTime, endTime, hours } = buildWindowFromInputs(
    dateStr,
    timeStr,
    hoursVal,
  );

  const [allActiveLots, occupiedMap] = await Promise.all([
    prisma.establishment.findMany({
      where: PUBLIC_ESTABLISHMENT_WHERE,
      orderBy: { hourlyRate: "asc" },
    }),
    getOccupiedSlotCounts(startTime, endTime),
  ]);

  const areas = Array.from(new Set(allActiveLots.map((l) => l.area)));

  const filteredLots = allActiveLots.filter((l) => {
    if (area && area !== "All" && l.area !== area) return false;
    if (vehicleType === "MOTORCYCLE" && !l.supportsMotorcycle) return false;
    if (q) {
      const ql = q.toLowerCase();
      return (
        l.name.toLowerCase().includes(ql) ||
        l.area.toLowerCase().includes(ql) ||
        l.address.toLowerCase().includes(ql)
      );
    }
    return true;
  });

  const enriched = filteredLots.map((lot) => ({
    ...lot,
    availableSlots: Math.max(
      0,
      lot.totalSlots - (occupiedMap.get(lot.id) ?? 0),
    ),
  }));

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F7] text-[#0B0B0D]">
      <Navbar />
      <Suspense fallback={null}>
        <ExploreClient
          initialLots={enriched}
          initialQuery={q}
          initialArea={area}
          initialDate={dateStr}
          initialTime={timeStr}
          initialHours={hours}
          initialVehicleType={vehicleType}
          initialView={initialView}
          areas={areas}
        />
      </Suspense>
      <Footer />
    </div>
  );
}
