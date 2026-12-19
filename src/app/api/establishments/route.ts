import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { PUBLIC_ESTABLISHMENT_WHERE } from "@/lib/platform";
import {
  getOccupiedSlotCounts,
  scheduleExpireStaleHolds,
} from "@/lib/availability";
import { buildWindowFromInputs } from "@/lib/format";

export async function GET(request: Request) {
  try {
    scheduleExpireStaleHolds();

    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim().toLowerCase() ?? "";
    const area = searchParams.get("area")?.trim() ?? "";
    const covered = searchParams.get("covered") === "true";
    const vehicleType = searchParams.get("vehicleType") ?? "CAR";
    const sort = searchParams.get("sort") ?? "price";
    const dateStr = searchParams.get("date");
    const timeStr = searchParams.get("time");
    const hoursParam = searchParams.get("hours");

    const startParam = searchParams.get("startTime");
    const endParam = searchParams.get("endTime");

    let startTime: Date;
    let endTime: Date;

    if (startParam && endParam) {
      startTime = new Date(startParam);
      endTime = new Date(endParam);
    } else {
      const win = buildWindowFromInputs(dateStr, timeStr, hoursParam);
      startTime = win.startTime;
      endTime = win.endTime;
    }

    const [lots, occupiedMap] = await Promise.all([
      prisma.establishment.findMany({
        where: {
          ...PUBLIC_ESTABLISHMENT_WHERE,
          ...(area && area !== "All" ? { area } : {}),
          ...(covered ? { isCovered: true } : {}),
          ...(vehicleType === "MOTORCYCLE" ? { supportsMotorcycle: true } : {}),
        },
        orderBy: { hourlyRate: "asc" },
      }),
      getOccupiedSlotCounts(startTime, endTime),
    ]);

    const filtered = lots.filter((lot) => {
      if (!q) return true;
      return (
        lot.name.toLowerCase().includes(q) ||
        lot.area.toLowerCase().includes(q) ||
        lot.address.toLowerCase().includes(q)
      );
    });

    const enriched = filtered.map((lot) => ({
      ...lot,
      availableSlots: Math.max(
        0,
        lot.totalSlots - (occupiedMap.get(lot.id) ?? 0),
      ),
    }));

    enriched.sort((a, b) => {
      if (sort === "slots") {
        return b.availableSlots - a.availableSlots;
      }
      const rateA = vehicleType === "MOTORCYCLE" ? a.motorcycleRate : a.hourlyRate;
      const rateB = vehicleType === "MOTORCYCLE" ? b.motorcycleRate : b.hourlyRate;
      return rateA - rateB;
    });

    return NextResponse.json({
      establishments: enriched,
      window: {
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
      },
    });
  } catch (err) {
    console.error("GET /api/establishments error:", err);
    return NextResponse.json(
      { error: "Failed to load parking establishments." },
      { status: 500 },
    );
  }
}
