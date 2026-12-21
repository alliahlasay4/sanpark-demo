import { after } from "next/server";
import { BookingStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type DbClient = Prisma.TransactionClient | typeof prisma;

export async function expireStaleHolds(db: DbClient = prisma): Promise<void> {
  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

  await db.booking.updateMany({
    where: {
      OR: [
        {
          status: BookingStatus.PENDING,
          holdExpiresAt: { lt: now },
        },
        {
          isOpenTime: true,
          status: BookingStatus.CONFIRMED,
          startTime: { lt: oneHourAgo },
        },
      ],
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
  isOpenTime = false,
  startTime?: Date | null,
): BookingStatus {
  if (
    status === BookingStatus.PENDING &&
    holdExpiresAt !== null &&
    holdExpiresAt < now
  ) {
    return BookingStatus.EXPIRED;
  }
  if (
    isOpenTime &&
    status === BookingStatus.CONFIRMED &&
    startTime &&
    startTime.getTime() + 60 * 60 * 1000 < now.getTime()
  ) {
    return BookingStatus.EXPIRED;
  }
  return status;
}

export function isBlockingBookingStatus(status: BookingStatus): boolean {
  return (
    status === BookingStatus.PENDING ||
    status === BookingStatus.CONFIRMED ||
    status === BookingStatus.CHECKED_IN
  );
}

export async function getActiveBookingCountsByEstablishment(
  establishmentIds: string[],
  db: DbClient = prisma,
  now = new Date(),
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (establishmentIds.length === 0) return counts;

  const rows = await db.booking.findMany({
    where: {
      establishmentId: { in: establishmentIds },
      status: {
        in: [
          BookingStatus.PENDING,
          BookingStatus.CONFIRMED,
          BookingStatus.CHECKED_IN,
        ],
      },
    },
    select: {
      establishmentId: true,
      status: true,
      holdExpiresAt: true,
      isOpenTime: true,
      startTime: true,
    },
  });

  for (const row of rows) {
    const resolved = resolveBookingStatus(
      row.status,
      row.holdExpiresAt,
      now,
      row.isOpenTime,
      row.startTime,
    );
    if (isBlockingBookingStatus(resolved)) {
      counts.set(
        row.establishmentId,
        (counts.get(row.establishmentId) ?? 0) + 1,
      );
    }
  }

  return counts;
}

export async function countActiveBookingsForEstablishment(
  establishmentId: string,
  db: DbClient = prisma,
  now = new Date(),
): Promise<number> {
  const counts = await getActiveBookingCountsByEstablishment(
    [establishmentId],
    db,
    now,
  );
  return counts.get(establishmentId) ?? 0;
}

function activeOccupancyWhere(startTime: Date, endTime: Date, now: Date) {
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  return {
    startTime: { lt: endTime },
    AND: [
      {
        OR: [
          { endTime: { gt: startTime } },
          { endTime: null },
        ],
      },
      {
        OR: [
          { status: BookingStatus.CONFIRMED, isOpenTime: false },
          {
            status: BookingStatus.CONFIRMED,
            isOpenTime: true,
            startTime: { gte: oneHourAgo },
          },
          { status: BookingStatus.CHECKED_IN },
          {
            status: BookingStatus.PENDING,
            holdExpiresAt: { gt: now },
          },
        ],
      },
    ],
  };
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
      ...activeOccupancyWhere(startTime, endTime, now),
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
      ...activeOccupancyWhere(startTime, endTime, now),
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
