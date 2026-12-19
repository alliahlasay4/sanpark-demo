import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireDriver } from "@/lib/auth";
import { createCheckoutForBooking } from "@/lib/payments";

const checkoutSchema = z.object({
  bookingId: z.string().min(1),
});

export async function POST(request: Request) {
  try {
    const user = await requireDriver();
    const body = await request.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Missing booking ID." }, { status: 400 });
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

    const url = new URL(request.url);
    const origin = `${url.protocol}//${url.host}`;

    const result = await createCheckoutForBooking(booking.id, origin);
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
          { error: "Your 20-minute reservation hold expired. Please select a slot again." },
          { status: 409 },
        );
      }
    }
    console.error("POST /api/payments/checkout error:", err);
    return NextResponse.json(
      { error: "Failed to start payment checkout." },
      { status: 500 },
    );
  }
}
