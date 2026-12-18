import { NextResponse } from "next/server";
import { BookingStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import {
  getOccupiedSlotCounts,
  resolveBookingStatus,
  scheduleExpireStaleHolds,
} from "@/lib/availability";

export async function GET() {
  try {
    await requireAdmin();
    scheduleExpireStaleHolds();

    const now = new Date();
    const oneHourLater = new Date(now.getTime() + 60 * 60 * 1000);

    const [bookings, establishments, paidAggregate, occupiedMap] =
      await Promise.all([
        prisma.booking.findMany({
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                vehicleDetails: true,
                licenseNumber: true,
                orcrDocumentName: true,
                driversLicenseName: true,
                vehicles: {
                  select: {
                    id: true,
                    plateNumber: true,
                    orcrDocumentName: true,
                    isDefault: true,
                  },
                },
              },
            },
            establishment: { select: { id: true, name: true, area: true } },
            payment: true,
          },
          orderBy: { createdAt: "desc" },
          take: 100,
        }),
        prisma.establishment.findMany({
          orderBy: { name: "asc" },
        }),
        prisma.payment.aggregate({
          where: { status: PaymentStatus.PAID },
          _sum: { amount: true },
        }),
        getOccupiedSlotCounts(now, oneHourLater),
      ]);

    const normalizedBookings = bookings.map((b) => ({
      ...b,
      endTime: b.endTime ? b.endTime.toISOString() : null,
      checkedOutAt: b.checkedOutAt ? b.checkedOutAt.toISOString() : null,
      status: resolveBookingStatus(
        b.status,
        b.holdExpiresAt,
        now,
        b.isOpenTime,
        b.startTime,
      ),
    }));

    const establishmentsWithOccupancy = establishments.map((lot) => {
      const occupiedNow = occupiedMap.get(lot.id) ?? 0;
      return {
        ...lot,
        occupiedNow,
        availableNow: Math.max(0, lot.totalSlots - occupiedNow),
      };
    });

    const confirmedCount = normalizedBookings.filter(
      (b) => b.status === BookingStatus.CONFIRMED,
    ).length;
    const checkedInCount = normalizedBookings.filter(
      (b) => b.status === BookingStatus.CHECKED_IN,
    ).length;
    const totalRevenue = paidAggregate._sum.amount ?? 0;
    const totalCapacity = establishments
      .filter((l) => l.isActive)
      .reduce((sum, l) => sum + l.totalSlots, 0);
    const totalOccupied = establishmentsWithOccupancy
      .filter((l) => l.isActive)
      .reduce((sum, l) => sum + l.occupiedNow, 0);

    return NextResponse.json({
      metrics: {
        confirmedCount,
        checkedInCount,
        totalRevenue,
        totalCapacity,
        totalOccupied,
      },
      bookings: normalizedBookings,
      establishments: establishmentsWithOccupancy,
    });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "UNAUTHORIZED") {
        return NextResponse.json({ error: "Please log in." }, { status: 401 });
      }
      if (err.message === "FORBIDDEN") {
        return NextResponse.json({ error: "Admin access required." }, { status: 403 });
      }
    }
    console.error("GET /api/admin/overview error:", err);
    return NextResponse.json(
      { error: "Failed to load admin overview." },
      { status: 500 },
    );
  }
}
