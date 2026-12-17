import { prisma } from "@/lib/prisma";
import {
  getOccupiedSlotCounts,
  scheduleExpireStaleHolds,
} from "@/lib/availability";
import { getDefaultBookingWindow } from "@/lib/format";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { HomeDiscoveryClient } from "@/components/HomeDiscoveryClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  scheduleExpireStaleHolds();
  const defaultWindow = getDefaultBookingWindow();

  const [lots, occupiedMap] = await Promise.all([
    prisma.establishment.findMany({
      where: { isActive: true },
      orderBy: { hourlyRate: "asc" },
    }),
    getOccupiedSlotCounts(defaultWindow.startTime, defaultWindow.endTime),
  ]);

  const enrichedLots = lots.map((lot) => ({
    id: lot.id,
    slug: lot.slug,
    name: lot.name,
    area: lot.area,
    address: lot.address,
    lat: lot.lat,
    lng: lot.lng,
    hourlyRate: lot.hourlyRate,
    motorcycleRate: lot.motorcycleRate,
    totalSlots: lot.totalSlots,
    availableSlots: Math.max(
      0,
      lot.totalSlots - (occupiedMap.get(lot.id) ?? 0),
    ),
    openTime: lot.openTime,
    closeTime: lot.closeTime,
    isCovered: lot.isCovered,
    supportsMotorcycle: lot.supportsMotorcycle,
    hasCctv: lot.hasCctv,
    hasPwdAccess: lot.hasPwdAccess,
    imageUrl: lot.imageUrl,
  }));

  const areas = Array.from(new Set(lots.map((l) => l.area)));

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F7] text-[#0B0B0D]">
      <Navbar />
      <HomeDiscoveryClient
        lots={enrichedLots}
        areas={areas}
        defaultDate={defaultWindow.dateStr}
        defaultTime={defaultWindow.startHourStr}
        defaultHours={defaultWindow.hours}
      />
      <Footer />
    </div>
  );
}
