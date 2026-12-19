import { NextResponse } from "next/server";
import { z } from "zod";
import { KycStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

const kycSchema = z.object({
  kycStatus: z.enum([KycStatus.VERIFIED, KycStatus.REJECTED]),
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
    const parsed = kycSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid KYC decision." },
        { status: 400 },
      );
    }

    if (
      parsed.data.kycStatus === KycStatus.REJECTED &&
      (!parsed.data.reason || parsed.data.reason.length < 3)
    ) {
      return NextResponse.json(
        { error: "Please provide a reason when rejecting driver KYC." },
        { status: 400 },
      );
    }

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target || target.role !== Role.DRIVER) {
      return NextResponse.json(
        { error: "Driver account not found." },
        { status: 404 },
      );
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        kycStatus: parsed.data.kycStatus,
        kycReviewedAt: new Date(),
        kycRejectionReason:
          parsed.data.kycStatus === KycStatus.REJECTED
            ? parsed.data.reason ?? null
            : null,
      },
      select: {
        id: true,
        kycStatus: true,
        kycReviewedAt: true,
        kycRejectionReason: true,
      },
    });

    return NextResponse.json({ user: updated });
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
    console.error("PATCH /api/admin/users/[id]/kyc error:", err);
    return NextResponse.json(
      { error: "Could not update driver KYC status." },
      { status: 500 },
    );
  }
}
