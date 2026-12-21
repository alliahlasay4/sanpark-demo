import { redirect } from "next/navigation";
import { BookingStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { PUBLIC_ESTABLISHMENT_WHERE } from "@/lib/platform";
import {
  getOccupiedSlotCounts,
  scheduleExpireStaleHolds,
} from "@/lib/availability";
import { getDefaultBookingWindow } from "@/lib/format";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { HomeDiscoveryClient } from "@/components/HomeDiscoveryClient";
import type {
  DashboardBooking,
  LastBookedLot,
} from "@/components/DriverActiveBookingsDashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getSessionUser();
  if (session?.role === Role.HOST) {
    redirect("/host");
  }
  if (session?.role === Role.ADMIN) {
    redirect("/admin");
  }

  scheduleExpireStaleHolds();
  const defaultWindow = getDefaultBookingWindow();
  const now = new Date();

  const [lots, occupiedMap] = await Promise.all([
    prisma.establishment.findMany({
      where: PUBLIC_ESTABLISHMENT_WHERE,
      orderBy: { hourlyRate: "asc" },
    }),
    getOccupiedSlotCounts(defaultWindow.startTime, defaultWindow.endTime),
  ]);

  let activeBookings: DashboardBooking[] = [];
  let lastBookedLot: LastBookedLot | null = null;

  if (session?.role === Role.DRIVER) {
    const rawActive = await prisma.booking.findMany({
      where: {
        userId: session.id,
        AND: [
          {
            OR: [
              { endTime: { gt: now } },
              { endTime: null },
            ],
          },
          {
            OR: [
              { status: BookingStatus.CHECKED_IN },
              { status: BookingStatus.CONFIRMED },
              {
                status: BookingStatus.PENDING,
                holdExpiresAt: { gt: now },
              },
            ],
          },
        ],
      },
      include: {
        establishment: {
          select: { name: true, area: true, lat: true, lng: true },
        },
      },
      orderBy: { startTime: "asc" },
    });

    const urgencyRank: Record<string, number> = {
      PENDING: 0,
      CHECKED_IN: 1,
      CONFIRMED: 2,
    };

    rawActive.sort((a, b) => {
      const rankDiff = (urgencyRank[a.status] ?? 9) - (urgencyRank[b.status] ?? 9);
      if (rankDiff !== 0) return rankDiff;
      if (a.status === BookingStatus.PENDING && b.status === BookingStatus.PENDING) {
        return (
          (a.holdExpiresAt?.getTime() ?? a.startTime.getTime()) -
          (b.holdExpiresAt?.getTime() ?? b.startTime.getTime())
        );
      }
      if (a.status === BookingStatus.CHECKED_IN && b.status === BookingStatus.CHECKED_IN) {
        return (
          (a.endTime?.getTime() ?? Number.MAX_SAFE_INTEGER) -
          (b.endTime?.getTime() ?? Number.MAX_SAFE_INTEGER)
        );
      }
      return a.startTime.getTime() - b.startTime.getTime();
    });

    activeBookings = rawActive.map((b) => ({
      id: b.id,
      referenceCode: b.referenceCode,
      plateNumber: b.plateNumber,
      vehicleType: b.vehicleType,
      status: b.status,
      startTime: b.startTime.toISOString(),
      endTime: b.endTime ? b.endTime.toISOString() : null,
      holdExpiresAt: b.holdExpiresAt ? b.holdExpiresAt.toISOString() : null,
      establishmentName: b.establishment.name,
      establishmentArea: b.establishment.area,
      establishmentLat: b.establishment.lat,
      establishmentLng: b.establishment.lng,
    }));

    if (activeBookings.length === 0) {
      const recent = await prisma.booking.findFirst({
        where: {
          userId: session.id,
          status: { not: BookingStatus.CANCELLED },
          establishment: PUBLIC_ESTABLISHMENT_WHERE,
        },
        include: {
          establishment: {
            select: { slug: true, name: true, area: true },
          },
        },
        orderBy: { createdAt: "desc" },
      });

      if (recent) {
        lastBookedLot = {
          slug: recent.establishment.slug,
          name: recent.establishment.name,
          area: recent.establishment.area,
          vehicleType: recent.vehicleType,
        };
      }
    }
  }

  const activeBooking = activeBookings[0] ?? null;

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

  const registeredTypes = session
    ? session.vehicles.length > 0
      ? Array.from(new Set(session.vehicles.map((v) => v.vehicleType)))
      : [session.defaultVehicleType]
    : [];
  const defaultVehicleType =
    session?.vehicles.find((v) => v.isDefault)?.vehicleType ??
    session?.defaultVehicleType ??
    "CAR";
  const showVehicleToggle =
    !session ||
    (registeredTypes.includes("CAR") && registeredTypes.includes("MOTORCYCLE"));

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F7] text-[#0B0B0D]">
      <Navbar />
      <HomeDiscoveryClient
        lots={enrichedLots}
        areas={areas}
        defaultDate={defaultWindow.dateStr}
        defaultTime={defaultWindow.startHourStr}
        defaultHours={defaultWindow.hours}
        defaultVehicleType={defaultVehicleType}
        showVehicleToggle={showVehicleToggle}
        sessionUser={
          session ? { name: session.name, role: session.role } : null
        }
        activeBooking={activeBooking}
        activeBookings={activeBookings}
        lastBookedLot={lastBookedLot}
      />
      <Footer />
    </div>
  );
}
