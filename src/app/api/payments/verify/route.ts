import { NextResponse } from "next/server";
import { z } from "zod";
import { PaymentMethod } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireDriver } from "@/lib/auth";
import { verifyCheckoutForBooking } from "@/lib/payments";

const verifySchema = z.object({
  bookingId: z.string().min(1),
  action: z.enum(["APPROVE", "FAIL"]).optional(),
  method: z.nativeEnum(PaymentMethod).optional(),
});

export async function POST(request: Request) {
  try {
    const user = await requireDriver();
    const body = await request.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const booking = await prisma.booking.findUnique({
      where: { id: parsed.data.bookingId },
      select: { id: true, userId: true },
    });

    if (!booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    if (booking.userId !== user.id) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const result = await verifyCheckoutForBooking(booking.id, {
      action: parsed.data.action,
      method: parsed.data.method,
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "UNAUTHORIZED") {
        return NextResponse.json({ error: "Please log in first." }, { status: 401 });
      }
      if (err.message === "FORBIDDEN") {
        return NextResponse.json(
          { error: "Driver account required." },
          { status: 403 },
        );
      }
      if (err.message === "HOLD_EXPIRED") {
        return NextResponse.json(
          { error: "Your 20-minute reservation hold expired. Please book again." },
          { status: 409 },
        );
      }
    }
    console.error("POST /api/payments/verify error:", err);
    return NextResponse.json(
      { error: "Failed to verify payment." },
      { status: 500 },
    );
  }
}
