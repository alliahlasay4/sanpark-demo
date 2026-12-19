import { NextResponse } from "next/server";
import { BookingStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireHost } from "@/lib/auth";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const host = await requireHost();
    const { id } = await context.params;

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: { establishment: { select: { hostId: true } } },
    });
    if (!booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    if (booking.establishment.hostId !== host.id) {
      return NextResponse.json(
        { error: "You can only check in reservations at your own lots." },
        { status: 403 },
      );
    }

    if (booking.status !== BookingStatus.CONFIRMED) {
      return NextResponse.json(
        { error: "Only confirmed bookings can be checked in." },
        { status: 400 },
      );
    }

    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: {
        status: BookingStatus.CHECKED_IN,
        checkedInAt: new Date(),
      },
    });

    return NextResponse.json({ booking: updated });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "UNAUTHORIZED") {
        return NextResponse.json({ error: "Please log in." }, { status: 401 });
      }
      if (err.message === "FORBIDDEN") {
        return NextResponse.json(
          { error: "Host access required." },
          { status: 403 },
        );
      }
    }
    console.error("POST /api/host/bookings/[id]/checkin error:", err);
    return NextResponse.json(
      { error: "Could not check in booking." },
      { status: 500 },
    );
  }
}
