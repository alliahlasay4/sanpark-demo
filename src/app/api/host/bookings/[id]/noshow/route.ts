import { NextResponse } from "next/server";
import { BookingStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireHost } from "@/lib/auth";
import { settleBookingToHostTx } from "@/lib/settlement";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const host = await requireHost();
    const { id } = await context.params;
    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id },
        include: {
          establishment: { select: { hostId: true, name: true } },
          payment: { select: { status: true, amount: true } },
        },
      });

      if (!booking) {
        throw new Error("NOT_FOUND");
      }

      if (booking.establishment.hostId !== host.id) {
        throw new Error("FORBIDDEN_LOT");
      }

      if (booking.isOpenTime) {
        throw new Error("OPEN_TIME_NOT_ELIGIBLE");
      }

      if (booking.status !== BookingStatus.CONFIRMED) {
        throw new Error("INVALID_STATUS");
      }

      if (!booking.endTime || booking.endTime.getTime() > now.getTime()) {
        throw new Error("NOT_YET_ENDED");
      }

      const updatedBooking = await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: BookingStatus.COMPLETED,
          checkedOutAt: now,
          disputeNote: "Settled as no-show by host",
        },
      });

      const collectedByPlatform =
        booking.payment?.status === PaymentStatus.PAID
          ? booking.payment.amount
          : 0;

      const settlement = await settleBookingToHostTx(tx, booking, {
        finalTotalAmount: booking.totalAmount,
        collectedByPlatform,
        descriptionSuffix: "No-show settlement",
        now,
      });

      return { booking: updatedBooking, settlement };
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "UNAUTHORIZED") {
        return NextResponse.json({ error: "Please log in." }, { status: 401 });
      }
      if (err.message === "FORBIDDEN" || err.message === "FORBIDDEN_LOT") {
        return NextResponse.json(
          { error: "You can only settle reservations at your own lots." },
          { status: 403 },
        );
      }
      if (err.message === "NOT_FOUND") {
        return NextResponse.json(
          { error: "Booking not found." },
          { status: 404 },
        );
      }
      if (err.message === "OPEN_TIME_NOT_ELIGIBLE") {
        return NextResponse.json(
          { error: "Open-time reservations expire automatically if unused." },
          { status: 400 },
        );
      }
      if (err.message === "INVALID_STATUS") {
        return NextResponse.json(
          { error: "Only confirmed bookings can be marked as no-show." },
          { status: 400 },
        );
      }
      if (err.message === "NOT_YET_ENDED") {
        return NextResponse.json(
          {
            error:
              "A booking can only be marked as no-show after its scheduled end time has passed.",
          },
          { status: 400 },
        );
      }
    }
    console.error("POST /api/host/bookings/[id]/noshow error:", err);
    return NextResponse.json(
      { error: "Could not settle no-show booking." },
      { status: 500 },
    );
  }
}
