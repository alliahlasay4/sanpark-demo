import { after } from "next/server";
import { BookingStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type DbClient = Prisma.TransactionClient | typeof prisma;

export async function expireStaleHolds(db: DbClient = prisma): Promise<void> {
  await db.booking.updateMany({
    where: {
      status: BookingStatus.PENDING,
      holdExpiresAt: {
        lt: new Date(),
      },
    },
    data: {
      status: BookingStatus.EXPIRED,
    },
  });
}

export function scheduleExpireStaleHolds(): void {
  after(async () => {
    try {
      await expireStaleHolds();
    } catch (err) {
      console.error("Background expireStaleHolds error:", err);
    }
  });
}

export function resolveBookingStatus(
  status: BookingStatus,
  holdExpiresAt: Date | null,
  now = new Date(),
): BookingStatus {
  if (
    status === BookingStatus.PENDING &&
    holdExpiresAt !== null &&
    holdExpiresAt < now
  ) {
    return BookingStatus.EXPIRED;
  }
  return status;
}

export async function getOccupiedSlotCounts(
  startTime: Date,
  endTime: Date,
  establishmentIds?: string[],
  db: typeof prisma = prisma,
): Promise<Map<string, number>> {
  const now = new Date();
  const rows = await db.booking.groupBy({
    by: ["establishmentId"],
    where: {
      ...(establishmentIds ? { establishmentId: { in: establishmentIds } } : {}),
      startTime: { lt: endTime },
      endTime: { gt: startTime },
      OR: [
        { status: BookingStatus.CONFIRMED },
        { status: BookingStatus.CHECKED_IN },
        {
          status: BookingStatus.PENDING,
          holdExpiresAt: { gt: now },
        },
      ],
    },
    _count: {
      _all: true,
    },
  });

  const counts = new Map<string, number>();
  for (const row of rows) {
    counts.set(row.establishmentId, row._count._all);
  }
  return counts;
}

export async function getOccupiedSlotCount(
  establishmentId: string,
  startTime: Date,
  endTime: Date,
  db: DbClient = prisma,
): Promise<number> {
  const now = new Date();
  return db.booking.count({
    where: {
      establishmentId,
      startTime: { lt: endTime },
      endTime: { gt: startTime },
      OR: [
        { status: BookingStatus.CONFIRMED },
        { status: BookingStatus.CHECKED_IN },
        {
          status: BookingStatus.PENDING,
          holdExpiresAt: { gt: now },
        },
      ],
    },
  });
}

export async function getAvailableSlots(
  establishment: { id: string; totalSlots: number },
  startTime: Date,
  endTime: Date,
  db: DbClient = prisma,
): Promise<number> {
  const occupied = await getOccupiedSlotCount(
    establishment.id,
    startTime,
    endTime,
    db,
  );
  return Math.max(0, establishment.totalSlots - occupied);
}

export async function generateReferenceCode(
  db: DbClient = prisma,
): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const num = Math.floor(1000 + Math.random() * 9000);
    const code = `SP-${num}`;
    const existing = await db.booking.findUnique({
      where: { referenceCode: code },
      select: { id: true },
    });
    if (!existing) return code;
  }
  return `SP-${Date.now().toString().slice(-6)}`;
}
