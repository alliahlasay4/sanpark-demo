import { NextResponse } from "next/server";
import { BookingStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireDriver } from "@/lib/auth";
import { refundBookingToDriverWalletTx } from "@/lib/settlement";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireDriver();
    const { id } = await context.params;

    const result = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id },
        include: {
          establishment: { select: { name: true } },
          payment: { select: { status: true, amount: true } },
        },
      });

      if (!booking) {
        throw new Error("NOT_FOUND");
      }

      if (booking.userId !== user.id) {
        throw new Error("FORBIDDEN");
      }

      if (
        booking.status !== BookingStatus.PENDING &&
        booking.status !== BookingStatus.CONFIRMED
      ) {
        throw new Error("INVALID_STATUS");
      }

      if (
        booking.status === BookingStatus.CONFIRMED &&
        booking.startTime.getTime() <= Date.now()
      ) {
        throw new Error("PAST_START_TIME");
      }

      return refundBookingToDriverWalletTx(tx, booking, {
        reason: "Cancelled by driver before start time.",
        cancelledByRole: Role.DRIVER,
      });
    });

    return NextResponse.json({
      booking: result.updatedBooking,
      refundedAmount: result.refundedAmount,
    });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "UNAUTHORIZED") {
        return NextResponse.json(
          { error: "Please log in first." },
          { status: 401 },
        );
      }
      if (err.message === "FORBIDDEN") {
        return NextResponse.json({ error: "Forbidden." }, { status: 403 });
      }
      if (err.message === "NOT_FOUND") {
        return NextResponse.json(
          { error: "Booking not found." },
          { status: 404 },
        );
      }
      if (err.message === "INVALID_STATUS") {
        return NextResponse.json(
          { error: "Only pending or upcoming bookings can be cancelled." },
          { status: 400 },
        );
      }
      if (err.message === "PAST_START_TIME") {
        return NextResponse.json(
          {
            error:
              "Confirmed bookings can only be cancelled before the reservation start time.",
          },
          { status: 400 },
        );
      }
    }
    console.error("POST /api/bookings/[id]/cancel error:", err);
    return NextResponse.json(
      { error: "Could not cancel booking." },
      { status: 500 },
    );
  }
}
