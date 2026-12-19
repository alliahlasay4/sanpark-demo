import { NextResponse } from "next/server";
import { z } from "zod";
import { WalletTransactionType } from "@prisma/client";
import { requireDriver } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const topUpSchema = z.object({
  amount: z
    .number()
    .int("Top-up amount must be a whole peso amount.")
    .min(50, "Minimum top-up is ₱50.")
    .max(50000, "Maximum single top-up is ₱50,000."),
  channel: z.enum(["GCASH", "MAYA", "QRPH", "CARD"]),
});

const CHANNEL_LABELS: Record<"GCASH" | "MAYA" | "QRPH" | "CARD", string> = {
  GCASH: "GCash",
  MAYA: "Maya",
  QRPH: "QR Ph",
  CARD: "Card",
};

export async function POST(request: Request) {
  try {
    const user = await requireDriver();
    const body = await request.json();
    const parsed = topUpSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid top-up amount." },
        { status: 400 },
      );
    }

    const { amount, channel } = parsed.data;

    const result = await prisma.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: { id: user.id },
        data: {
          walletBalance: { increment: amount },
        },
        select: { walletBalance: true },
      });

      const transaction = await tx.walletTransaction.create({
        data: {
          userId: user.id,
          type: WalletTransactionType.TOP_UP,
          amount,
          balanceAfter: updatedUser.walletBalance,
          description: `Wallet top-up via ${CHANNEL_LABELS[channel]}`,
        },
      });

      return {
        walletBalance: updatedUser.walletBalance,
        transaction,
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
          { error: "Driver account required." },
          { status: 403 },
        );
      }
    }
    console.error("POST /api/wallet/topup error:", err);
    return NextResponse.json(
      { error: "Could not complete wallet top-up." },
      { status: 500 },
    );
  }
}
