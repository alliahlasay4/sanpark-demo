import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

const configSchema = z.object({
  commissionRatePercent: z.coerce
    .number()
    .int("Commission must be a whole percentage.")
    .min(0, "Commission cannot be negative.")
    .max(50, "Commission cannot exceed 50%."),
});

export async function PATCH(request: Request) {
  try {
    await requireAdmin();
    const body = await request.json();
    const parsed = configSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid commission rate." },
        { status: 400 },
      );
    }

    const config = await prisma.platformConfig.upsert({
      where: { id: "default" },
      update: { commissionRatePercent: parsed.data.commissionRatePercent },
      create: {
        id: "default",
        commissionRatePercent: parsed.data.commissionRatePercent,
      },
    });

    return NextResponse.json({ config });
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
    console.error("PATCH /api/admin/config error:", err);
    return NextResponse.json(
      { error: "Could not update platform configuration." },
      { status: 500 },
    );
  }
}
