import { NextResponse } from "next/server";
import { z } from "zod";
import { BookingStatus, PaymentStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import {
  refundBookingToDriverWalletTx,
  settleBookingToHostTx,
} from "@/lib/settlement";

const disputeSchema = z.object({
  action: z.enum(["FORCE_CANCEL", "FORCE_COMPLETE"]),
  reason: z
    .string()
    .trim()
    .min(5, "Please enter a brief audit reason (at least 5 characters).")
    .max(300),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = disputeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid dispute action." },
        { status: 400 },
      );
    }

    const { action, reason } = parsed.data;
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

      if (action === "FORCE_CANCEL") {
        if (
          booking.status !== BookingStatus.CONFIRMED &&
          booking.status !== BookingStatus.CHECKED_IN
        ) {
          throw new Error("INVALID_STATUS_CANCEL");
        }

        const { updatedBooking, refundedAmount } =
          await refundBookingToDriverWalletTx(tx, booking, {
            reason,
            cancelledByRole: Role.ADMIN,
          });

        return { booking: updatedBooking, refundedAmount, settled: false };
      }

      // FORCE_COMPLETE: closes a stuck CHECKED_IN booking at the prepaid base/deposit amount
      if (booking.status !== BookingStatus.CHECKED_IN) {
        throw new Error("INVALID_STATUS_COMPLETE");
      }

      const finalAmount = booking.isOpenTime
        ? booking.depositAmount
        : booking.totalAmount;
      const collectedByPlatform =
        booking.payment?.status === PaymentStatus.PAID
          ? Math.min(booking.payment.amount, finalAmount)
          : 0;

      const updatedBooking = await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: BookingStatus.COMPLETED,
          endTime: booking.endTime ?? now,
          checkedOutAt: now,
          totalAmount: finalAmount,
          disputeNote: `Admin force-complete: ${reason}`,
        },
      });

      const settlement = await settleBookingToHostTx(tx, booking, {
        finalTotalAmount: finalAmount,
        collectedByPlatform,
        descriptionSuffix: "Admin force-complete",
        now,
      });

      return { booking: updatedBooking, refundedAmount: 0, settlement };
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "UNAUTHORIZED") {
        return NextResponse.json({ error: "Please log in." }, { status: 401 });
      }
      if (err.message === "FORBIDDEN") {
        return NextResponse.json(
          { error: "Admin access required." },
          { status: 403 },
        );
      }
      if (err.message === "NOT_FOUND") {
        return NextResponse.json(
          { error: "Booking not found." },
          { status: 404 },
        );
      }
      if (err.message === "INVALID_STATUS_CANCEL") {
        return NextResponse.json(
          {
            error:
              "Only confirmed or checked-in bookings can be force-cancelled.",
          },
          { status: 400 },
        );
      }
      if (err.message === "INVALID_STATUS_COMPLETE") {
        return NextResponse.json(
          { error: "Only checked-in bookings can be force-completed." },
          { status: 400 },
        );
      }
    }
    console.error("POST /api/admin/bookings/[id]/dispute error:", err);
    return NextResponse.json(
      { error: "Could not resolve dispute." },
      { status: 500 },
    );
  }
}
