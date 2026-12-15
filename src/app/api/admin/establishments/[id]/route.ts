import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

const updateLotSchema = z.object({
  hourlyRate: z.coerce.number().int().min(10).max(500).optional(),
  motorcycleRate: z.coerce.number().int().min(5).max(300).optional(),
  totalSlots: z.coerce.number().int().min(1).max(500).optional(),
  isActive: z.boolean().optional(),
  isCovered: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateLotSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update data." },
        { status: 400 },
      );
    }

    const updated = await prisma.establishment.update({
      where: { id },
      data: parsed.data,
    });

    return NextResponse.json({ establishment: updated });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "UNAUTHORIZED") {
        return NextResponse.json({ error: "Please log in." }, { status: 401 });
      }
      if (err.message === "FORBIDDEN") {
        return NextResponse.json({ error: "Admin access required." }, { status: 403 });
      }
    }
    console.error("PATCH /api/admin/establishments/[id] error:", err);
    return NextResponse.json(
      { error: "Could not update parking establishment." },
      { status: 500 },
    );
  }
}
