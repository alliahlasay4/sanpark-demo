import { NextResponse } from "next/server";
import { z } from "zod";
import { BookingStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireHost } from "@/lib/auth";
import { refundBookingToDriverWalletTx } from "@/lib/settlement";

const cancelSchema = z.object({
  reason: z.string().trim().max(240).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const host = await requireHost();
    const { id } = await context.params;
    const rawBody = await request.json().catch(() => ({}));
    const parsed = cancelSchema.safeParse(rawBody);
    const reason =
      parsed.success && parsed.data.reason
        ? parsed.data.reason
        : "Cancelled by host prior to check-in.";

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

      if (booking.status !== BookingStatus.CONFIRMED) {
        throw new Error("INVALID_STATUS");
      }

      return refundBookingToDriverWalletTx(tx, booking, {
        reason,
        cancelledByRole: Role.HOST,
      });
    });

    return NextResponse.json({
      booking: result.updatedBooking,
      refundedAmount: result.refundedAmount,
    });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "UNAUTHORIZED") {
        return NextResponse.json({ error: "Please log in." }, { status: 401 });
      }
      if (err.message === "FORBIDDEN" || err.message === "FORBIDDEN_LOT") {
        return NextResponse.json(
          { error: "You can only cancel reservations at your own lots." },
          { status: 403 },
        );
      }
      if (err.message === "NOT_FOUND") {
        return NextResponse.json(
          { error: "Booking not found." },
          { status: 404 },
        );
      }
      if (err.message === "INVALID_STATUS") {
        return NextResponse.json(
          {
            error:
              "Hosts can only cancel confirmed bookings before check-in. Contact Admin for checked-in disputes.",
          },
          { status: 400 },
        );
      }
    }
    console.error("POST /api/host/bookings/[id]/cancel error:", err);
    return NextResponse.json(
      { error: "Could not cancel reservation." },
      { status: 500 },
    );
  }
}
