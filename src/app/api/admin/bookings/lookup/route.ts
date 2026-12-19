import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import {
  resolveBookingStatus,
  scheduleExpireStaleHolds,
} from "@/lib/availability";
import { parseSanParkQrPayload } from "@/lib/qr";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    scheduleExpireStaleHolds();

    const { searchParams } = new URL(request.url);
    const rawCode = searchParams.get("code") ?? searchParams.get("ref") ?? "";
    const parsed = parseSanParkQrPayload(rawCode);

    if (!parsed) {
      return NextResponse.json(
        { error: "Invalid SanPark QR code or reference format." },
        { status: 400 },
      );
    }

    const booking = await prisma.booking.findUnique({
      where: { referenceCode: parsed.referenceCode },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            vehicleDetails: true,
            licenseNumber: true,
            orcrDocumentName: true,
            driversLicenseName: true,
            walletBalance: true,
            vehicles: {
              select: {
                id: true,
                plateNumber: true,
                orcrDocumentName: true,
                isDefault: true,
              },
            },
          },
        },
        establishment: { select: { id: true, name: true, area: true } },
        payment: {
          select: {
            status: true,
            method: true,
            provider: true,
            paidAt: true,
          },
        },
      },
    });

    if (!booking) {
      return NextResponse.json(
        { error: `No reservation found for ${parsed.referenceCode}.` },
        { status: 404 },
      );
    }

    const now = new Date();
    const resolvedStatus = resolveBookingStatus(
      booking.status,
      booking.holdExpiresAt,
      now,
      booking.isOpenTime,
      booking.startTime,
    );

    return NextResponse.json({
      booking: {
        id: booking.id,
        referenceCode: booking.referenceCode,
        plateNumber: booking.plateNumber,
        vehicleType: booking.vehicleType,
        startTime: booking.startTime.toISOString(),
        endTime: booking.endTime ? booking.endTime.toISOString() : null,
        hours: booking.hours,
        isOpenTime: booking.isOpenTime,
        hourlyRateApplied: booking.hourlyRateApplied,
        depositAmount: booking.depositAmount,
        totalAmount: booking.totalAmount,
        checkedInAt: booking.checkedInAt
          ? booking.checkedInAt.toISOString()
          : null,
        checkedOutAt: booking.checkedOutAt
          ? booking.checkedOutAt.toISOString()
          : null,
        exitPaymentMethod: booking.exitPaymentMethod,
        status: resolvedStatus,
        user: booking.user,
        establishment: booking.establishment,
        payment: booking.payment
          ? {
              status: booking.payment.status,
              method: booking.payment.method,
              provider: booking.payment.provider,
              paidAt: booking.payment.paidAt
                ? booking.payment.paidAt.toISOString()
                : null,
            }
          : null,
      },
    });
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
    }
    console.error("GET /api/admin/bookings/lookup error:", err);
    return NextResponse.json(
      { error: "Failed to look up reservation." },
      { status: 500 },
    );
  }
}
