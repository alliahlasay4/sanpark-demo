import {
  BookingStatus,
  PaymentMethod,
  PaymentProvider,
  PaymentStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";

export function isPayMongoConfigured(): boolean {
  const key = process.env.PAYMONGO_SECRET_KEY;
  return Boolean(key && key.trim().length > 0);
}

function payMongoAuthHeader(): string {
  const key = process.env.PAYMONGO_SECRET_KEY!.trim();
  return `Basic ${Buffer.from(`${key}:`).toString("base64")}`;
}

export async function createCheckoutForBooking(
  bookingId: string,
  origin: string,
) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      establishment: true,
      user: true,
      payment: true,
    },
  });

  if (!booking) {
    throw new Error("BOOKING_NOT_FOUND");
  }

  if (booking.status === BookingStatus.CONFIRMED || booking.status === BookingStatus.CHECKED_IN) {
    return {
      alreadyPaid: true,
      provider: booking.payment?.provider ?? PaymentProvider.TEST_SIMULATOR,
      checkoutUrl: `/bookings/${booking.id}`,
    };
  }

  if (
    booking.status === BookingStatus.EXPIRED ||
    booking.status === BookingStatus.CANCELLED ||
    (booking.holdExpiresAt && booking.holdExpiresAt < new Date())
  ) {
    if (booking.status === BookingStatus.PENDING) {
      await prisma.booking.update({
        where: { id: booking.id },
        data: { status: BookingStatus.EXPIRED },
      });
    }
    throw new Error("HOLD_EXPIRED");
  }

  if (isPayMongoConfigured()) {
    const successUrl = `${origin}/checkout/${booking.id}/return?status=success`;
    const cancelUrl = `${origin}/checkout/${booking.id}?cancelled=1`;

    const response = await fetch("https://api.paymongo.com/v1/checkout_sessions", {
      method: "POST",
      headers: {
        Authorization: payMongoAuthHeader(),
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        data: {
          attributes: {
            send_email_receipt: false,
            show_description: true,
            show_line_items: true,
            description: `SanPark Reservation ${booking.referenceCode} — ${booking.establishment.name}`,
            reference_number: booking.referenceCode,
            payment_method_types: ["gcash", "paymaya", "qrph", "card"],
            line_items: [
              {
                currency: "PHP",
                amount: booking.totalAmount * 100,
                name: `${booking.establishment.name} (${booking.hours} hr${booking.hours > 1 ? "s" : ""})`,
                quantity: 1,
              },
            ],
            billing: {
              name: booking.user.name,
              email: booking.user.email,
              phone: booking.user.phone || undefined,
            },
            success_url: successUrl,
            cancel_url: cancelUrl,
          },
        },
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`PAYMONGO_ERROR: ${text}`);
    }

    const json = await response.json();
    const sessionId: string = json.data.id;
    const checkoutUrl: string = json.data.attributes.checkout_url;

    await prisma.payment.upsert({
      where: { bookingId: booking.id },
      update: {
        provider: PaymentProvider.PAYMONGO,
        providerSessionId: sessionId,
        checkoutUrl,
        amount: booking.totalAmount,
        status: PaymentStatus.PENDING,
      },
      create: {
        bookingId: booking.id,
        provider: PaymentProvider.PAYMONGO,
        providerSessionId: sessionId,
        checkoutUrl,
        amount: booking.totalAmount,
        status: PaymentStatus.PENDING,
      },
    });

    return {
      alreadyPaid: false,
      provider: PaymentProvider.PAYMONGO,
      checkoutUrl,
    };
  }

  const localCheckoutUrl = `/checkout/${booking.id}`;
  const sessionId = booking.payment?.providerSessionId || `sim_${booking.referenceCode}_${Date.now()}`;

  await prisma.payment.upsert({
    where: { bookingId: booking.id },
    update: {
      provider: PaymentProvider.TEST_SIMULATOR,
      providerSessionId: sessionId,
      checkoutUrl: localCheckoutUrl,
      amount: booking.totalAmount,
      status: PaymentStatus.PENDING,
    },
    create: {
      bookingId: booking.id,
      provider: PaymentProvider.TEST_SIMULATOR,
      providerSessionId: sessionId,
      checkoutUrl: localCheckoutUrl,
      amount: booking.totalAmount,
      status: PaymentStatus.PENDING,
    },
  });

  return {
    alreadyPaid: false,
    provider: PaymentProvider.TEST_SIMULATOR,
    checkoutUrl: localCheckoutUrl,
  };
}

function mapPayMongoMethod(rawMethod?: string | null): PaymentMethod {
  switch (rawMethod?.toLowerCase()) {
    case "gcash":
      return PaymentMethod.GCASH;
    case "paymaya":
      return PaymentMethod.MAYA;
    case "qrph":
      return PaymentMethod.QRPH;
    default:
      return PaymentMethod.CARD;
  }
}

export async function verifyCheckoutForBooking(
  bookingId: string,
  options?: {
    action?: "APPROVE" | "FAIL";
    method?: PaymentMethod;
  },
) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { payment: true },
  });

  if (!booking) {
    throw new Error("BOOKING_NOT_FOUND");
  }

  if (
    booking.status === BookingStatus.CONFIRMED ||
    booking.status === BookingStatus.CHECKED_IN
  ) {
    return { paid: true, booking };
  }

  if (
    booking.status === BookingStatus.EXPIRED ||
    booking.status === BookingStatus.CANCELLED ||
    (booking.holdExpiresAt && booking.holdExpiresAt < new Date())
  ) {
    if (booking.status === BookingStatus.PENDING) {
      await prisma.booking.update({
        where: { id: booking.id },
        data: { status: BookingStatus.EXPIRED },
      });
    }
    throw new Error("HOLD_EXPIRED");
  }

  if (
    booking.payment?.provider === PaymentProvider.PAYMONGO &&
    booking.payment.providerSessionId &&
    isPayMongoConfigured()
  ) {
    const res = await fetch(
      `https://api.paymongo.com/v1/checkout_sessions/${booking.payment.providerSessionId}`,
      {
        headers: {
          Authorization: payMongoAuthHeader(),
          Accept: "application/json",
        },
      },
    );

    if (!res.ok) {
      throw new Error("PAYMONGO_VERIFY_FAILED");
    }

    const json = await res.json();
    const attrs = json?.data?.attributes;
    const payments = Array.isArray(attrs?.payments) ? attrs.payments : [];
    const paidPayment = payments.find(
      (p: { attributes?: { status?: string } }) =>
        p?.attributes?.status === "paid",
    );
    const paymentIntentStatus = attrs?.payment_intent?.attributes?.status;

    if (paidPayment || paymentIntentStatus === "succeeded") {
      const methodRaw =
        paidPayment?.attributes?.source?.type ||
        attrs?.payment_method_used ||
        "card";

      const updated = await prisma.$transaction(async (tx) => {
        await tx.payment.update({
          where: { bookingId: booking.id },
          data: {
            status: PaymentStatus.PAID,
            method: mapPayMongoMethod(methodRaw),
            paidAt: new Date(),
          },
        });
        return tx.booking.update({
          where: { id: booking.id },
          data: {
            status: BookingStatus.CONFIRMED,
            holdExpiresAt: null,
          },
          include: { payment: true, establishment: true },
        });
      });

      return { paid: true, booking: updated };
    }

    return { paid: false, booking };
  }

  // Built-in Test Payment Simulator path
  const action = options?.action ?? "APPROVE";
  const method = options?.method ?? PaymentMethod.GCASH;

  if (action === "FAIL") {
    await prisma.payment.upsert({
      where: { bookingId: booking.id },
      update: {
        provider: PaymentProvider.TEST_SIMULATOR,
        method,
        status: PaymentStatus.FAILED,
      },
      create: {
        bookingId: booking.id,
        provider: PaymentProvider.TEST_SIMULATOR,
        providerSessionId: `sim_${booking.referenceCode}`,
        checkoutUrl: `/checkout/${booking.id}`,
        method,
        amount: booking.totalAmount,
        status: PaymentStatus.FAILED,
      },
    });
    return { paid: false, failed: true, booking };
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.payment.upsert({
      where: { bookingId: booking.id },
      update: {
        provider: PaymentProvider.TEST_SIMULATOR,
        method,
        status: PaymentStatus.PAID,
        paidAt: new Date(),
      },
      create: {
        bookingId: booking.id,
        provider: PaymentProvider.TEST_SIMULATOR,
        providerSessionId: `sim_${booking.referenceCode}`,
        checkoutUrl: `/checkout/${booking.id}`,
        method,
        amount: booking.totalAmount,
        status: PaymentStatus.PAID,
        paidAt: new Date(),
      },
    });

    return tx.booking.update({
      where: { id: booking.id },
      data: {
        status: BookingStatus.CONFIRMED,
        holdExpiresAt: null,
      },
      include: { payment: true, establishment: true },
    });
  });

  return { paid: true, booking: updated };
}
