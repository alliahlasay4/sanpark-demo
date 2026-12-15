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
