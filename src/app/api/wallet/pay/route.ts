import { NextResponse } from "next/server";
import { z } from "zod";
import {
  BookingStatus,
  PaymentMethod,
  PaymentProvider,
  PaymentStatus,
  WalletTransactionType,
} from "@prisma/client";
import { requireDriver } from "@/lib/auth";
import { resolveBookingStatus } from "@/lib/availability";
import { prisma } from "@/lib/prisma";

const walletPaySchema = z.object({
  bookingId: z.string().min(1),
});

export async function POST(request: Request) {
  try {
    const user = await requireDriver();
    const body = await request.json();
    const parsed = walletPaySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Missing booking ID." },
        { status: 400 },
      );
    }

    const booking = await prisma.booking.findUnique({
      where: { id: parsed.data.bookingId },
      include: {
        establishment: { select: { name: true } },
      },
    });

    if (!booking) {
      return NextResponse.json(
        { error: "Booking not found." },
        { status: 404 },
      );
    }

    if (booking.userId !== user.id) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    if (
      booking.status === BookingStatus.CONFIRMED ||
      booking.status === BookingStatus.CHECKED_IN
    ) {
      return NextResponse.json({
        status: "PAID",
        bookingId: booking.id,
        referenceCode: booking.referenceCode,
        walletBalance: user.walletBalance,
      });
    }

    if (
      resolveBookingStatus(booking.status, booking.holdExpiresAt) ===
      BookingStatus.EXPIRED
    ) {
      await prisma.booking.update({
        where: { id: booking.id },
        data: { status: BookingStatus.EXPIRED },
      });
      return NextResponse.json(
        {
          error:
            "Your 20-minute reservation hold expired. Please select a slot again.",
        },
        { status: 409 },
      );
    }

    if (booking.status !== BookingStatus.PENDING) {
      return NextResponse.json(
        { error: "This booking cannot be paid with wallet." },
        { status: 409 },
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      // Atomic balance guard prevents concurrent double-spending
      const debited = await tx.user.updateMany({
        where: {
          id: booking.userId,
          walletBalance: { gte: booking.totalAmount },
        },
        data: {
          walletBalance: { decrement: booking.totalAmount },
        },
      });

      if (debited.count === 0) {
        throw new Error("INSUFFICIENT_BALANCE");
      }

      const updatedOwner = await tx.user.findUnique({
        where: { id: booking.userId },
        select: { walletBalance: true },
      });

      const paidAt = new Date();

      await tx.payment.upsert({
        where: { bookingId: booking.id },
        create: {
          bookingId: booking.id,
          provider: PaymentProvider.WALLET,
          method: PaymentMethod.WALLET,
          amount: booking.totalAmount,
          status: PaymentStatus.PAID,
          paidAt,
        },
        update: {
          provider: PaymentProvider.WALLET,
          method: PaymentMethod.WALLET,
          status: PaymentStatus.PAID,
          paidAt,
        },
      });

      await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: BookingStatus.CONFIRMED,
          holdExpiresAt: null,
        },
      });

      await tx.walletTransaction.create({
        data: {
          userId: booking.userId,
          type: WalletTransactionType.BOOKING_PAYMENT,
          amount: -booking.totalAmount,
          balanceAfter: updatedOwner?.walletBalance ?? 0,
          description: `Parking at ${booking.establishment.name}`,
          referenceCode: booking.referenceCode,
        },
      });

      return {
        status: "PAID" as const,
        bookingId: booking.id,
        referenceCode: booking.referenceCode,
        walletBalance: updatedOwner?.walletBalance ?? 0,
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
          { error: "Driver account required." },
          { status: 403 },
        );
      }
      if (err.message === "INSUFFICIENT_BALANCE") {
        return NextResponse.json(
          {
            error:
              "Insufficient SanPark Wallet balance. Please top up or choose another payment method.",
          },
          { status: 402 },
        );
      }
    }
    console.error("POST /api/wallet/pay error:", err);
    return NextResponse.json(
      { error: "Could not complete wallet payment." },
      { status: 500 },
    );
  }
}
