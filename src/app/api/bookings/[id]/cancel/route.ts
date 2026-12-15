import { NextResponse } from "next/server";
import { BookingStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;

    const booking = await prisma.booking.findUnique({ where: { id } });
    if (!booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    if (booking.userId !== user.id && user.role !== Role.ADMIN) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    if (
      booking.status !== BookingStatus.PENDING &&
      booking.status !== BookingStatus.CONFIRMED
    ) {
      return NextResponse.json(
        { error: "Only pending or upcoming bookings can be cancelled." },
        { status: 400 },
      );
    }

    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: {
        status: BookingStatus.CANCELLED,
        holdExpiresAt: null,
      },
    });

    return NextResponse.json({ booking: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Please log in first." }, { status: 401 });
    }
    console.error("POST /api/bookings/[id]/cancel error:", err);
    return NextResponse.json(
      { error: "Could not cancel booking." },
      { status: 500 },
    );
  }
}
