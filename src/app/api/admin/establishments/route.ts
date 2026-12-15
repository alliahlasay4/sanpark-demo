import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

const createLotSchema = z.object({
  name: z.string().trim().min(3),
  area: z.string().trim().min(2),
  address: z.string().trim().min(5),
  lat: z.coerce.number().min(14.4).max(14.8),
  lng: z.coerce.number().min(120.9).max(121.2),
  hourlyRate: z.coerce.number().int().min(10).max(500),
  motorcycleRate: z.coerce.number().int().min(5).max(300),
  totalSlots: z.coerce.number().int().min(1).max(500),
  openTime: z.string().trim().default("06:00"),
  closeTime: z.string().trim().default("22:00"),
  isCovered: z.boolean().default(true),
  supportsMotorcycle: z.boolean().default(true),
  hasCctv: z.boolean().default(true),
  hasPwdAccess: z.boolean().default(false),
  description: z.string().trim().min(5),
  instructions: z.string().trim().min(5),
});

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = await request.json();
    const parsed = createLotSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid lot details." },
        { status: 400 },
      );
    }

    const baseSlug = parsed.data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;

    const lot = await prisma.establishment.create({
      data: {
        ...parsed.data,
        slug,
        imageUrl: "/lots/greenhills.svg",
      },
    });

    return NextResponse.json({ establishment: lot }, { status: 201 });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "UNAUTHORIZED") {
        return NextResponse.json({ error: "Please log in." }, { status: 401 });
      }
      if (err.message === "FORBIDDEN") {
        return NextResponse.json({ error: "Admin access required." }, { status: 403 });
      }
    }
    console.error("POST /api/admin/establishments error:", err);
    return NextResponse.json(
      { error: "Could not create parking establishment." },
      { status: 500 },
    );
  }
}
