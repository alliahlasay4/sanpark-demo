import { NextResponse } from "next/server";
import { z } from "zod";
import { BookingStatus, EstablishmentApprovalStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { refundBookingToDriverWalletTx } from "@/lib/settlement";

const governanceSchema = z.object({
  approvalStatus: z.enum([
    EstablishmentApprovalStatus.APPROVED,
    EstablishmentApprovalStatus.REJECTED,
    EstablishmentApprovalStatus.SUSPENDED,
  ]),
  adminNote: z.string().trim().max(300).optional(),
  cancelUpcomingBookings: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = governanceSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid governance action." },
        { status: 400 },
      );
    }

    const { approvalStatus, adminNote, cancelUpcomingBookings } = parsed.data;
    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      const lot = await tx.establishment.findUnique({ where: { id } });
      if (!lot) {
        throw new Error("NOT_FOUND");
      }
      if (lot.deletedAt) {
        throw new Error("ARCHIVED");
      }

      const updatedLot = await tx.establishment.update({
        where: { id },
        data: {
          approvalStatus,
          adminNote: adminNote ?? null,
        },
      });

      let cancelledCount = 0;
      let totalRefunded = 0;

      if (
        approvalStatus === EstablishmentApprovalStatus.SUSPENDED &&
        cancelUpcomingBookings
      ) {
        const upcoming = await tx.booking.findMany({
          where: {
            establishmentId: id,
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
              reason:
                adminNote ||
                `Parking establishment "${lot.name}" was suspended by Admin.`,
              cancelledByRole: Role.ADMIN,
            },
          );
          cancelledCount += 1;
          totalRefunded += refundedAmount;
        }
      }

      return { establishment: updatedLot, cancelledCount, totalRefunded };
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
        return NextResponse.json(
          { error: "Parking establishment not found." },
          { status: 404 },
        );
      }
      if (err.message === "ARCHIVED") {
        return NextResponse.json(
          {
            error:
              "This listing was archived by its host and can no longer be modified.",
          },
          { status: 409 },
        );
      }
    }
    console.error("PATCH /api/admin/establishments/[id] error:", err);
    return NextResponse.json(
      { error: "Could not update establishment approval status." },
      { status: 500 },
    );
  }
}
