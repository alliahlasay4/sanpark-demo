import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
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

    const lot = await prisma.establishment.findFirst({
      where: {
        OR: [{ id }, { slug: id }],
      },
    });

    if (!lot) {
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
