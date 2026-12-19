import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import {
  resolveBookingStatus,
  scheduleExpireStaleHolds,
} from "@/lib/availability";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser();
    scheduleExpireStaleHolds();
    const { id } = await context.params;

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        establishment: true,
        payment: true,
        user: {
          select: { id: true, name: true, email: true, phone: true },
        },
      },
    });

    if (!booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    if (
      booking.userId !== user.id &&
      user.role !== Role.ADMIN &&
      !(user.role === Role.HOST && booking.establishment.hostId === user.id)
    ) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const normalizedBooking = {
      ...booking,
      status: resolveBookingStatus(booking.status, booking.holdExpiresAt),
    };

    const qrDataUrl = await QRCode.toDataURL(
      JSON.stringify({
        ref: normalizedBooking.referenceCode,
        plate: normalizedBooking.plateNumber,
        lot: normalizedBooking.establishment.name,
      }),
      { width: 240, margin: 1 },
    );

    return NextResponse.json({ booking: normalizedBooking, qrDataUrl });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Please log in first." }, { status: 401 });
    }
    console.error("GET /api/bookings/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to load booking." },
      { status: 500 },
    );
  }
}
