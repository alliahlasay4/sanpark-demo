import { NextResponse } from "next/server";
import { z } from "zod";
import { BookingStatus, WalletTransactionType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { calculateOpenTimeBilling } from "@/lib/format";

const checkoutSchema = z.object({
  paymentMethod: z
    .enum(["WALLET", "CASH", "GCASH", "MAYA", "QRPH", "CARD"])
    .default("CASH"),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
    const { id } = await context.params;

    const rawBody = await request.json().catch(() => ({}));
    const parsed = checkoutSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid settlement method." },
        { status: 400 },
      );
    }

    const { paymentMethod } = parsed.data;
    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id },
        include: {
          user: { select: { id: true, walletBalance: true } },
          payment: true,
        },
      });

      if (!booking) {
        throw new Error("NOT_FOUND");
      }

      if (booking.status !== BookingStatus.CHECKED_IN) {
        throw new Error("INVALID_STATUS");
      }

      let finalHours = booking.hours;
      let finalAmount = booking.totalAmount;
      let balanceDue = 0;

      if (booking.isOpenTime) {
        const billing = calculateOpenTimeBilling(
          booking.startTime,
          now,
          booking.hourlyRateApplied,
          booking.depositAmount,
        );
        finalHours = billing.billedHours;
        finalAmount = billing.totalAmount;
        balanceDue = billing.balanceDue;

        if (balanceDue > 0 && paymentMethod === "WALLET") {
          if (booking.user.walletBalance < balanceDue) {
            throw new Error("INSUFFICIENT_WALLET_BALANCE");
          }

          const updatedUser = await tx.user.update({
            where: { id: booking.user.id },
            data: { walletBalance: { decrement: balanceDue } },
            select: { walletBalance: true },
          });

          await tx.walletTransaction.create({
            data: {
              userId: booking.user.id,
              type: WalletTransactionType.BOOKING_PAYMENT,
              amount: -balanceDue,
              balanceAfter: updatedUser.walletBalance,
              description: `Open Time exit balance (${booking.referenceCode})`,
              referenceCode: booking.referenceCode,
            },
          });
        }

        if (booking.payment && balanceDue > 0) {
          await tx.payment.update({
            where: { id: booking.payment.id },
            data: { amount: finalAmount },
          });
        }
      }

      const updatedBooking = await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: BookingStatus.COMPLETED,
          endTime: booking.endTime ?? now,
          checkedOutAt: now,
          hours: finalHours,
          totalAmount: finalAmount,
          exitPaymentMethod: booking.isOpenTime ? paymentMethod : null,
          exitSettledAt: booking.isOpenTime ? now : null,
        },
      });

      return {
        booking: updatedBooking,
        balanceDue,
      };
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
      if (err.message === "INVALID_STATUS") {
        return NextResponse.json(
          { error: "Only checked-in bookings can be checked out." },
          { status: 400 },
        );
      }
      if (err.message === "INSUFFICIENT_WALLET_BALANCE") {
        return NextResponse.json(
          {
            error:
              "Driver wallet balance is insufficient for the exit balance. Collect at the gate instead.",
          },
          { status: 400 },
        );
      }
    }
    console.error("POST /api/admin/bookings/[id]/checkout error:", err);
    return NextResponse.json(
      { error: "Could not check out booking." },
      { status: 500 },
    );
  }
}
