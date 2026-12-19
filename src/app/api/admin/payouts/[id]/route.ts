import { NextResponse } from "next/server";
import { z } from "zod";
import { HostLedgerType, PayoutStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

const processPayoutSchema = z.object({
  status: z.enum([PayoutStatus.PAID, PayoutStatus.REJECTED]),
  adminReference: z.string().trim().max(100).optional(),
  adminNote: z.string().trim().max(240).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = processPayoutSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payout decision." },
        { status: 400 },
      );
    }

    const { status, adminReference, adminNote } = parsed.data;
    if (status === PayoutStatus.PAID && !adminReference) {
      return NextResponse.json(
        { error: "Please enter a transfer reference code before marking paid." },
        { status: 400 },
      );
    }

    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      // Atomic status guard prevents double-processing or double-refunds
      const claimed = await tx.payoutRequest.updateMany({
        where: { id, status: PayoutStatus.PENDING },
        data: {
          status,
          adminReference: adminReference ?? null,
          adminNote: adminNote ?? null,
          processedAt: now,
        },
      });

      if (claimed.count === 0) {
        const exists = await tx.payoutRequest.findUnique({ where: { id } });
        if (!exists) throw new Error("NOT_FOUND");
        throw new Error("ALREADY_PROCESSED");
      }

      const payout = await tx.payoutRequest.findUnique({ where: { id } });
      if (!payout) throw new Error("NOT_FOUND");

      if (status === PayoutStatus.REJECTED) {
        const updatedHost = await tx.user.update({
          where: { id: payout.hostId },
          data: {
            hostBalance: { increment: payout.amount },
          },
          select: { hostBalance: true },
        });

        await tx.hostLedgerEntry.create({
          data: {
            hostId: payout.hostId,
            payoutRequestId: payout.id,
            type: HostLedgerType.PAYOUT_REFUND,
            amount: payout.amount,
            balanceAfter: updatedHost.hostBalance,
            description: `Payout request rejected (${adminNote || "Returned to balance"})`,
            referenceCode: payout.id.slice(-8).toUpperCase(),
          },
        });
      }

      return { payout };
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
          { error: "Payout request not found." },
          { status: 404 },
        );
      }
      if (err.message === "ALREADY_PROCESSED") {
        return NextResponse.json(
          { error: "This payout request has already been processed." },
          { status: 409 },
        );
      }
    }
    console.error("PATCH /api/admin/payouts/[id] error:", err);
    return NextResponse.json(
      { error: "Could not process payout request." },
      { status: 500 },
    );
  }
}
