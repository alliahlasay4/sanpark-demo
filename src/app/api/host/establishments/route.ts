import { NextResponse } from "next/server";
import { z } from "zod";
import { EstablishmentApprovalStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireHost } from "@/lib/auth";

const createLotSchema = z.object({
  name: z.string().trim().min(3, "Lot name must be at least 3 characters."),
  area: z.string().trim().min(2, "Please provide an area or city."),
  address: z.string().trim().min(5, "Please provide the street address."),
  lat: z.coerce.number().min(4.5).max(21.5),
  lng: z.coerce.number().min(116.0).max(127.0),
  hourlyRate: z.coerce.number().int().min(10).max(500),
  motorcycleRate: z.coerce.number().int().min(5).max(300),
  totalSlots: z.coerce.number().int().min(1).max(500),
  openTime: z.string().trim().default("06:00"),
  closeTime: z.string().trim().default("22:00"),
  isCovered: z.boolean().default(true),
  supportsMotorcycle: z.boolean().default(true),
  hasCctv: z.boolean().default(true),
  hasPwdAccess: z.boolean().default(false),
  description: z.string().trim().min(5, "Please add a short description."),
  instructions: z
    .string()
    .trim()
    .min(5, "Please add gate check-in instructions."),
});

export async function POST(request: Request) {
  try {
    const host = await requireHost();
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
    const slug = `${baseSlug || "lot"}-${Date.now().toString().slice(-5)}`;

    const lot = await prisma.establishment.create({
      data: {
        ...parsed.data,
        hostId: host.id,
        slug,
        isActive: true,
        approvalStatus: EstablishmentApprovalStatus.PENDING,
        adminNote: null,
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
        return NextResponse.json(
          { error: "Host access required." },
          { status: 403 },
        );
      }
    }
    console.error("POST /api/host/establishments error:", err);
    return NextResponse.json(
      { error: "Could not submit parking establishment." },
      { status: 500 },
    );
  }
}
