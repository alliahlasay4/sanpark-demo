import { NextResponse } from "next/server";
import { BookingStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { expireStaleHolds, getOccupiedSlotCount } from "@/lib/availability";

export async function GET() {
  try {
    await requireAdmin();
    await expireStaleHolds();

    const now = new Date();
    const oneHourLater = new Date(now.getTime() + 60 * 60 * 1000);

    const [bookings, establishments, paidPayments] = await Promise.all([
      prisma.booking.findMany({
        include: {
          user: { select: { id: true, name: true, email: true, phone: true } },
          establishment: { select: { id: true, name: true, area: true } },
          payment: true,
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.establishment.findMany({
        orderBy: { name: "asc" },
      }),
      prisma.payment.findMany({
        where: { status: PaymentStatus.PAID },
        select: { amount: true },
      }),
    ]);

    const establishmentsWithOccupancy = await Promise.all(
      establishments.map(async (lot) => {
        const occupiedNow = await getOccupiedSlotCount(
          lot.id,
          now,
          oneHourLater,
        );
        return {
          ...lot,
          occupiedNow,
          availableNow: Math.max(0, lot.totalSlots - occupiedNow),
        };
      }),
    );

    const confirmedCount = bookings.filter(
      (b) => b.status === BookingStatus.CONFIRMED,
    ).length;
    const checkedInCount = bookings.filter(
      (b) => b.status === BookingStatus.CHECKED_IN,
    ).length;
    const totalRevenue = paidPayments.reduce((sum, p) => sum + p.amount, 0);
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
      bookings,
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
