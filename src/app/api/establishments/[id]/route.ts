import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { isEstablishmentPubliclyBookable } from "@/lib/platform";
import {
  getAvailableSlots,
  scheduleExpireStaleHolds,
} from "@/lib/availability";
import { buildWindowFromInputs } from "@/lib/format";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    scheduleExpireStaleHolds();
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const dateStr = searchParams.get("date");
    const timeStr = searchParams.get("time");
    const hoursParam = searchParams.get("hours");

    const [lot, user] = await Promise.all([
      prisma.establishment.findFirst({
        where: {
          OR: [{ id }, { slug: id }],
        },
        include: {
          host: {
            select: { id: true, name: true, accountStatus: true },
          },
        },
      }),
      getSessionUser(),
    ]);

    if (!lot || lot.deletedAt) {
      return NextResponse.json(
        { error: "Parking establishment not found." },
        { status: 404 },
      );
    }

    const isBookable = isEstablishmentPubliclyBookable(lot);
    const canPreviewUnpublished =
      user?.role === Role.ADMIN ||
      (user?.role === Role.HOST && lot.hostId === user.id);

    if (!isBookable && !canPreviewUnpublished) {
      return NextResponse.json(
        { error: "Parking establishment not found." },
        { status: 404 },
      );
    }

    const { startTime, endTime } = buildWindowFromInputs(
      dateStr,
      timeStr,
      hoursParam,
    );
    const availableSlots = await getAvailableSlots(lot, startTime, endTime);

    return NextResponse.json({
      establishment: {
        ...lot,
        isBookable,
        availableSlots,
      },
      window: {
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
      },
    });
  } catch (err) {
    console.error("GET /api/establishments/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to load parking establishment." },
      { status: 500 },
    );
  }
}
