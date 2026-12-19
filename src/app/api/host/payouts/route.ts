import { NextResponse } from "next/server";
import { z } from "zod";
import { HostLedgerType, PayoutMethod, PayoutStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireHost } from "@/lib/auth";

const payoutSchema = z.object({
  amount: z.coerce
    .number()
    .int("Payout amount must be a whole peso amount.")
    .min(1, "Minimum payout request is ₱1."),
  method: z.nativeEnum(PayoutMethod),
  accountName: z.string().trim().min(2, "Please enter the account name."),
  accountNumber: z
    .string()
    .trim()
    .min(4, "Please enter a valid account or mobile number."),
});

export async function POST(request: Request) {
  try {
    const host = await requireHost();
    const body = await request.json();
    const parsed = payoutSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payout request." },
        { status: 400 },
      );
    }

    const { amount, method, accountName, accountNumber } = parsed.data;

    const result = await prisma.$transaction(async (tx) => {
      const debited = await tx.user.updateMany({
        where: {
          id: host.id,
          hostBalance: { gte: amount },
        },
        data: {
          hostBalance: { decrement: amount },
        },
      });

      if (debited.count === 0) {
        throw new Error("INSUFFICIENT_BALANCE");
      }

      const updatedHost = await tx.user.findUnique({
        where: { id: host.id },
        select: { hostBalance: true },
      });

      const payout = await tx.payoutRequest.create({
        data: {
          hostId: host.id,
          amount,
          method,
          accountName,
          accountNumber,
          status: PayoutStatus.PENDING,
        },
      });

      const ledgerEntry = await tx.hostLedgerEntry.create({
        data: {
          hostId: host.id,
          payoutRequestId: payout.id,
          type: HostLedgerType.PAYOUT_REQUEST,
          amount: -amount,
          balanceAfter: updatedHost?.hostBalance ?? 0,
          description: `Payout request via ${method} (${accountName} · ${accountNumber})`,
          referenceCode: payout.id.slice(-8).toUpperCase(),
        },
      });

      return {
        payout,
        ledgerEntry,
        hostBalance: updatedHost?.hostBalance ?? 0,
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
          { error: "Host access required." },
          { status: 403 },
        );
      }
      if (err.message === "INSUFFICIENT_BALANCE") {
        return NextResponse.json(
          { error: "Insufficient available host payout balance." },
          { status: 400 },
        );
      }
    }
    console.error("POST /api/host/payouts error:", err);
    return NextResponse.json(
      { error: "Could not submit payout request." },
      { status: 500 },
    );
  }
}
