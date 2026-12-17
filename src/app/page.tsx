import { prisma } from "@/lib/prisma";
import { expireStaleHolds, getAvailableSlots } from "@/lib/availability";
import { getDefaultBookingWindow } from "@/lib/format";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { HomeDiscoveryClient } from "@/components/HomeDiscoveryClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await expireStaleHolds();
  const defaultWindow = getDefaultBookingWindow();

  const lots = await prisma.establishment.findMany({
    where: { isActive: true },
    orderBy: { hourlyRate: "asc" },
  });

  const enrichedLots = await Promise.all(
    lots.map(async (lot) => {
      const availableSlots = await getAvailableSlots(
        lot,
        defaultWindow.startTime,
        defaultWindow.endTime,
      );
      return {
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
        availableSlots,
        openTime: lot.openTime,
        closeTime: lot.closeTime,
        isCovered: lot.isCovered,
        supportsMotorcycle: lot.supportsMotorcycle,
        hasCctv: lot.hasCctv,
        hasPwdAccess: lot.hasPwdAccess,
        imageUrl: lot.imageUrl,
      };
    }),
  );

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
