import { NextResponse } from "next/server";
import { z } from "zod";
import { VehicleType } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const createVehicleSchema = z.object({
  vehicleType: z.enum([VehicleType.CAR, VehicleType.MOTORCYCLE]),
  details: z
    .string()
    .trim()
    .min(2, "Please select or enter your vehicle make and model."),
  plateNumber: z
    .string()
    .trim()
    .transform((val) => val.toUpperCase().replace(/\s+/g, " "))
    .refine(
      (val) => /^[A-Z0-9][A-Z0-9\s-]{2,10}[A-Z0-9]$/.test(val),
      "Please enter a valid plate number (e.g. NAA 4821).",
    ),
  setAsDefault: z.boolean().optional(),
});

export async function GET() {
  try {
    const user = await requireUser();
    const vehicles = await prisma.vehicle.findMany({
      where: { userId: user.id },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    });

    return NextResponse.json({ vehicles });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Please log in." }, { status: 401 });
    }
    console.error("GET /api/profile/vehicles error:", err);
    return NextResponse.json(
      { error: "Could not load vehicles." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const parsed = createVehicleSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid vehicle details." },
        { status: 400 },
      );
    }

    const existingCount = await prisma.vehicle.count({
      where: { userId: user.id },
    });

    const duplicate = await prisma.vehicle.findFirst({
      where: {
        userId: user.id,
        plateNumber: parsed.data.plateNumber,
      },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: "You already have a vehicle registered with this plate number." },
        { status: 409 },
      );
    }

    const shouldBeDefault = existingCount === 0 || Boolean(parsed.data.setAsDefault);

    const vehicle = await prisma.$transaction(async (tx) => {
      if (shouldBeDefault) {
        await tx.vehicle.updateMany({
          where: { userId: user.id, isDefault: true },
          data: { isDefault: false },
        });
        await tx.user.update({
          where: { id: user.id },
          data: {
            defaultVehicleType: parsed.data.vehicleType,
            vehicleDetails: parsed.data.details,
            defaultPlateNumber: parsed.data.plateNumber,
          },
        });
      }

      return tx.vehicle.create({
        data: {
          userId: user.id,
          vehicleType: parsed.data.vehicleType,
          details: parsed.data.details,
          plateNumber: parsed.data.plateNumber,
          isDefault: shouldBeDefault,
        },
      });
    });

    return NextResponse.json({ vehicle }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Please log in." }, { status: 401 });
    }
    console.error("POST /api/profile/vehicles error:", err);
    return NextResponse.json(
      { error: "Could not add vehicle." },
      { status: 500 },
    );
  }
}
