import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;

    const target = await prisma.vehicle.findUnique({ where: { id } });
    if (!target || target.userId !== user.id) {
      return NextResponse.json({ error: "Vehicle not found." }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.vehicle.updateMany({
        where: { userId: user.id, isDefault: true },
        data: { isDefault: false },
      });

      const nextDefault = await tx.vehicle.update({
        where: { id },
        data: { isDefault: true },
      });

      await tx.user.update({
        where: { id: user.id },
        data: {
          defaultVehicleType: target.vehicleType,
          vehicleDetails: target.details,
          defaultPlateNumber: target.plateNumber,
        },
      });

      return nextDefault;
    });

    return NextResponse.json({ vehicle: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Please log in." }, { status: 401 });
    }
    console.error("PATCH /api/profile/vehicles/[id] error:", err);
    return NextResponse.json(
      { error: "Could not update default vehicle." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;

    const target = await prisma.vehicle.findUnique({ where: { id } });
    if (!target || target.userId !== user.id) {
      return NextResponse.json({ error: "Vehicle not found." }, { status: 404 });
    }

    const remaining = await prisma.vehicle.findMany({
      where: { userId: user.id, id: { not: id } },
      orderBy: { createdAt: "asc" },
    });

    if (remaining.length === 0) {
      return NextResponse.json(
        { error: "You must keep at least one vehicle on your profile." },
        { status: 400 },
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.vehicle.delete({ where: { id } });

      if (target.isDefault) {
        const replacement = remaining[0];
        await tx.vehicle.update({
          where: { id: replacement.id },
          data: { isDefault: true },
        });
        await tx.user.update({
          where: { id: user.id },
          data: {
            defaultVehicleType: replacement.vehicleType,
            vehicleDetails: replacement.details,
            defaultPlateNumber: replacement.plateNumber,
          },
        });
      }
    });

    return NextResponse.json({ deletedId: id });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Please log in." }, { status: 401 });
    }
    console.error("DELETE /api/profile/vehicles/[id] error:", err);
    return NextResponse.json(
      { error: "Could not remove vehicle." },
      { status: 500 },
    );
  }
}
