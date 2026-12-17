import { BookingStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionClaims } from "@/lib/auth";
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
  const now = new Date();

  const [session, lots, occupiedMap] = await Promise.all([
    getSessionClaims(),
    prisma.establishment.findMany({
      where: { isActive: true },
      orderBy: { hourlyRate: "asc" },
    }),
    getOccupiedSlotCounts(defaultWindow.startTime, defaultWindow.endTime),
  ]);

  let activeBooking: {
    id: string;
    referenceCode: string;
    plateNumber: string;
    status: BookingStatus;
    startTime: string;
    endTime: string;
    establishmentName: string;
    establishmentArea: string;
  } | null = null;

  if (session?.role === Role.DRIVER) {
    const nextBooking = await prisma.booking.findFirst({
      where: {
        userId: session.userId,
        endTime: { gt: now },
        OR: [
          { status: BookingStatus.CHECKED_IN },
          { status: BookingStatus.CONFIRMED },
          {
            status: BookingStatus.PENDING,
            holdExpiresAt: { gt: now },
          },
        ],
      },
      include: {
        establishment: {
          select: { name: true, area: true },
        },
      },
      orderBy: { startTime: "asc" },
    });

    if (nextBooking) {
      activeBooking = {
        id: nextBooking.id,
        referenceCode: nextBooking.referenceCode,
        plateNumber: nextBooking.plateNumber,
        status: nextBooking.status,
        startTime: nextBooking.startTime.toISOString(),
        endTime: nextBooking.endTime.toISOString(),
        establishmentName: nextBooking.establishment.name,
        establishmentArea: nextBooking.establishment.area,
      };
    }
  }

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
        sessionUser={
          session ? { name: session.name, role: session.role } : null
        }
        activeBooking={activeBooking}
      />
      <Footer />
    </div>
  );
}
