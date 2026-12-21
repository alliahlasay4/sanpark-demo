import { NextResponse } from "next/server";
import { z } from "zod";
import { PayoutMethod } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

const createWithdrawalSchema = z.object({
  amount: z.coerce
    .number()
    .int("Withdrawal amount must be a whole peso amount.")
    .min(1, "Minimum withdrawal is ₱1."),
  method: z.nativeEnum(PayoutMethod),
  accountName: z
    .string()
    .trim()
    .min(2, "Please enter the destination account name.")
    .max(100),
  accountNumber: z
    .string()
    .trim()
    .min(4, "Please enter a valid account or mobile number.")
    .max(60),
  referenceCode: z
    .string()
    .trim()
    .min(3, "Please enter the transfer reference code.")
    .max(100),
  note: z.string().trim().max(240).optional(),
});

export async function GET() {
  try {
    await requireAdmin();

    const [commissionAggregate, withdrawalAggregate, withdrawals] =
      await Promise.all([
        prisma.booking.aggregate({
          where: { settledToHostAt: { not: null } },
          _sum: { platformFeeAmount: true },
        }),
        prisma.platformWithdrawal.aggregate({
          _sum: { amount: true },
        }),
        prisma.platformWithdrawal.findMany({
          include: {
            admin: {
              select: { id: true, name: true, email: true },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 100,
        }),
      ]);

    const totalPlatformCommission =
      commissionAggregate._sum.platformFeeAmount ?? 0;
    const totalPlatformWithdrawn = withdrawalAggregate._sum.amount ?? 0;
    const availablePlatformCommission = Math.max(
      0,
      totalPlatformCommission - totalPlatformWithdrawn,
    );

    return NextResponse.json({
      totalPlatformCommission,
      totalPlatformWithdrawn,
      availablePlatformCommission,
      withdrawals: withdrawals.map((w) => ({
        ...w,
        createdAt: w.createdAt.toISOString(),
      })),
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
    console.error("GET /api/admin/withdrawals error:", err);
    return NextResponse.json(
      { error: "Failed to load platform withdrawals." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();
    const parsed = createWithdrawalSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid withdrawal details.",
        },
        { status: 400 },
      );
    }

    const { amount, method, accountName, accountNumber, referenceCode, note } =
      parsed.data;

    const result = await prisma.$transaction(async (tx) => {
      // Ensure singleton PlatformConfig row exists and lock it to serialize concurrent withdrawals
      await tx.platformConfig.upsert({
        where: { id: "default" },
        update: {},
        create: { id: "default", commissionRatePercent: 10 },
      });
      await tx.$queryRaw`SELECT id FROM "PlatformConfig" WHERE id = 'default' FOR UPDATE`;

      const [commissionAggregate, withdrawalAggregate] = await Promise.all([
        tx.booking.aggregate({
          where: { settledToHostAt: { not: null } },
          _sum: { platformFeeAmount: true },
        }),
        tx.platformWithdrawal.aggregate({
          _sum: { amount: true },
        }),
      ]);

      const totalPlatformCommission =
        commissionAggregate._sum.platformFeeAmount ?? 0;
      const totalPlatformWithdrawn = withdrawalAggregate._sum.amount ?? 0;
      const availablePlatformCommission = Math.max(
        0,
        totalPlatformCommission - totalPlatformWithdrawn,
      );

      if (amount > availablePlatformCommission) {
        throw new Error("INSUFFICIENT_COMMISSION");
      }

      const withdrawal = await tx.platformWithdrawal.create({
        data: {
          adminId: admin.id,
          amount,
          method,
          accountName,
          accountNumber,
          referenceCode,
          note: note || null,
        },
        include: {
          admin: {
            select: { id: true, name: true, email: true },
          },
        },
      });

      return {
        withdrawal: {
          ...withdrawal,
          createdAt: withdrawal.createdAt.toISOString(),
        },
        totalPlatformCommission,
        totalPlatformWithdrawn: totalPlatformWithdrawn + amount,
        availablePlatformCommission: availablePlatformCommission - amount,
      };
    });

    return NextResponse.json(result, { status: 201 });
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
      if (err.message === "INSUFFICIENT_COMMISSION") {
        return NextResponse.json(
          {
            error: "Withdrawal amount exceeds available platform commission.",
          },
          { status: 400 },
        );
      }
    }
    console.error("POST /api/admin/withdrawals error:", err);
    return NextResponse.json(
      { error: "Could not record commission withdrawal." },
      { status: 500 },
    );
  }
}
