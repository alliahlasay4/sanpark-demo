import { NextResponse } from "next/server";
import { z } from "zod";
import { BookingStatus, KycStatus, VehicleType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireDriver } from "@/lib/auth";
import {
  getPlatformConfig,
  isEstablishmentPubliclyBookable,
} from "@/lib/platform";
import {
  expireStaleHolds,
  generateReferenceCode,
  getAvailableSlots,
  resolveBookingStatus,
  scheduleExpireStaleHolds,
} from "@/lib/availability";

const createBookingSchema = z.object({
  establishmentId: z.string().min(1),
  plateNumber: z
    .string()
    .trim()
    .min(3, "Please enter a valid plate number.")
    .max(16, "Plate number is too long."),
  vehicleType: z.nativeEnum(VehicleType).default(VehicleType.CAR),
  startTime: z.string().min(1),
  isOpenTime: z.boolean().default(false),
  hours: z.coerce
    .number()
    .min(1)
    .max(12.5)
    .refine(
      (v) => Number.isInteger(v * 2),
      "Duration must be in 30-minute increments.",
    )
    .default(1),
});

export async function GET() {
  try {
    const user = await requireDriver();
    scheduleExpireStaleHolds();
    const now = new Date();

    const bookings = await prisma.booking.findMany({
      where: { userId: user.id },
      include: {
        establishment: true,
        payment: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const normalizedBookings = bookings.map((b) => ({
      ...b,
      status: resolveBookingStatus(
        b.status,
        b.holdExpiresAt,
        now,
        b.isOpenTime,
        b.startTime,
      ),
    }));

    return NextResponse.json({ bookings: normalizedBookings });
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
    }
    console.error("GET /api/bookings error:", err);
    return NextResponse.json(
      { error: "Failed to load bookings." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireDriver();

    if (user.kycStatus === KycStatus.REJECTED) {
      return NextResponse.json(
        {
          error: user.kycRejectionReason
            ? `Your driver verification was rejected: ${user.kycRejectionReason}. Please re-upload your documents in Profile.`
            : "Your driver verification was rejected. Please re-upload your OR/CR and driver's license in Profile before booking.",
        },
        { status: 403 },
      );
    }

    const body = await request.json();
    const parsed = createBookingSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid booking details." },
        { status: 400 },
      );
    }

    const startTime = new Date(parsed.data.startTime);
    if (Number.isNaN(startTime.getTime())) {
      return NextResponse.json(
        { error: "Invalid start time." },
        { status: 400 },
      );
    }

    // Allow slight clock tolerance of 15 mins in the past
    if (startTime.getTime() < Date.now() - 15 * 60 * 1000) {
      return NextResponse.json(
        { error: "Please choose an upcoming arrival time." },
        { status: 400 },
      );
    }

    const isOpenTime = parsed.data.isOpenTime;
    const effectiveHours = isOpenTime ? 1 : parsed.data.hours;

    if (isOpenTime && startTime.getTime() > Date.now() + 90 * 60 * 1000) {
      return NextResponse.json(
        { error: "Open Time is only available for immediate / same-day arrivals." },
        { status: 400 },
      );
    }

    const endTime = isOpenTime
      ? null
      : new Date(startTime.getTime() + effectiveHours * 60 * 60 * 1000);
    const availabilityEndTime =
      endTime ?? new Date(startTime.getTime() + 60 * 60 * 1000);
    const normalizedPlate = parsed.data.plateNumber.toUpperCase();

    const booking = await prisma.$transaction(async (tx) => {
      await expireStaleHolds(tx);

      const establishment = await tx.establishment.findUnique({
        where: { id: parsed.data.establishmentId },
        include: { host: { select: { accountStatus: true } } },
      });

      if (!establishment || !isEstablishmentPubliclyBookable(establishment)) {
        throw new Error("ESTABLISHMENT_UNAVAILABLE");
      }

      if (
        parsed.data.vehicleType === VehicleType.MOTORCYCLE &&
        !establishment.supportsMotorcycle
      ) {
        throw new Error("MOTORCYCLE_NOT_SUPPORTED");
      }

      const available = await getAvailableSlots(
        establishment,
        startTime,
        availabilityEndTime,
        tx,
      );

      if (available <= 0) {
        throw new Error("NO_SLOTS_AVAILABLE");
      }

      const config = await getPlatformConfig(tx);
      const hourlyRateApplied =
        parsed.data.vehicleType === VehicleType.MOTORCYCLE
          ? establishment.motorcycleRate
          : establishment.hourlyRate;
      const totalAmount = Math.round(hourlyRateApplied * effectiveHours);
      const depositAmount = isOpenTime ? hourlyRateApplied : 0;
      const referenceCode = await generateReferenceCode(tx);
      const holdExpiresAt = new Date(Date.now() + 20 * 60 * 1000);

      // Save user's latest plate as default convenience
      await tx.user.update({
        where: { id: user.id },
        data: { defaultPlateNumber: normalizedPlate },
      });

      return tx.booking.create({
        data: {
          referenceCode,
          userId: user.id,
          establishmentId: establishment.id,
          plateNumber: normalizedPlate,
          vehicleType: parsed.data.vehicleType,
          startTime,
          endTime,
          hours: effectiveHours,
          isOpenTime,
          hourlyRateApplied,
          depositAmount,
          totalAmount,
          commissionRatePercent: config.commissionRatePercent,
          status: BookingStatus.PENDING,
          holdExpiresAt,
        },
        include: {
          establishment: true,
        },
      });
    });

    return NextResponse.json({ booking }, { status: 201 });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "UNAUTHORIZED") {
        return NextResponse.json(
          { error: "Please log in to reserve a parking space." },
          { status: 401 },
        );
      }
      if (err.message === "FORBIDDEN") {
        return NextResponse.json(
          { error: "Only driver accounts can reserve parking spots." },
          { status: 403 },
        );
      }
      if (err.message === "ESTABLISHMENT_UNAVAILABLE") {
        return NextResponse.json(
          { error: "This parking establishment is currently unavailable." },
          { status: 404 },
        );
      }
      if (err.message === "MOTORCYCLE_NOT_SUPPORTED") {
        return NextResponse.json(
          { error: "This parking lot does not support motorcycles." },
          { status: 400 },
        );
      }
      if (err.message === "NO_SLOTS_AVAILABLE") {
        return NextResponse.json(
          { error: "No slots are available for the selected time window." },
          { status: 409 },
        );
      }
    }
    console.error("POST /api/bookings error:", err);
    return NextResponse.json(
      { error: "Could not create reservation. Please try again." },
      { status: 500 },
    );
  }
}
