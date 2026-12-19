import { NextResponse } from "next/server";
import { z } from "zod";
import { AccountStatus, BookingStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { refundBookingToDriverWalletTx } from "@/lib/settlement";

const statusSchema = z.object({
  accountStatus: z.enum([AccountStatus.ACTIVE, AccountStatus.SUSPENDED]),
  cancelUpcomingBookings: z.boolean().optional(),
  reason: z.string().trim().max(240).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = statusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid status update." },
        { status: 400 },
      );
    }

    const { accountStatus, cancelUpcomingBookings, reason } = parsed.data;
    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({ where: { id } });
      if (!target) {
        throw new Error("NOT_FOUND");
      }

      if (target.role === Role.ADMIN) {
        throw new Error("CANNOT_MODIFY_ADMIN");
      }

      const updated = await tx.user.update({
        where: { id },
        data: { accountStatus },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          accountStatus: true,
        },
      });

      let cancelledCount = 0;
      let totalRefunded = 0;

      if (
        accountStatus === AccountStatus.SUSPENDED &&
        target.role === Role.HOST &&
        cancelUpcomingBookings
      ) {
        const upcoming = await tx.booking.findMany({
          where: {
            establishment: { hostId: id },
            status: BookingStatus.CONFIRMED,
            startTime: { gt: now },
          },
          include: {
            establishment: { select: { name: true } },
            payment: { select: { status: true, amount: true } },
          },
        });

        for (const booking of upcoming) {
          const { refundedAmount } = await refundBookingToDriverWalletTx(
            tx,
            booking,
            {
              reason: reason || "Host account suspended by SanPark Admin.",
              cancelledByRole: Role.ADMIN,
            },
          );
          cancelledCount += 1;
          totalRefunded += refundedAmount;
        }
      }

      return { user: updated, cancelledCount, totalRefunded };
    });

    return NextResponse.json(result);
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
      if (err.message === "NOT_FOUND") {
        return NextResponse.json({ error: "User not found." }, { status: 404 });
      }
      if (err.message === "CANNOT_MODIFY_ADMIN") {
        return NextResponse.json(
          { error: "Admin accounts cannot be suspended from the dashboard." },
          { status: 403 },
        );
      }
    }
    console.error("PATCH /api/admin/users/[id]/status error:", err);
    return NextResponse.json(
      { error: "Could not update user account status." },
      { status: 500 },
    );
  }
}
