import { NextResponse } from "next/server";
import { z } from "zod";
import { EstablishmentApprovalStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireHost } from "@/lib/auth";

const updateLotSchema = z.object({
  // Identity/location fields (trigger PENDING re-review when changed)
  name: z.string().trim().min(3).optional(),
  area: z.string().trim().min(2).optional(),
  address: z.string().trim().min(5).optional(),
  lat: z.coerce.number().min(4.5).max(21.5).optional(),
  lng: z.coerce.number().min(116.0).max(127.0).optional(),
  // Operational fields (freely editable)
  hourlyRate: z.coerce.number().int().min(10).max(500).optional(),
  motorcycleRate: z.coerce.number().int().min(5).max(300).optional(),
  totalSlots: z.coerce.number().int().min(1).max(500).optional(),
  openTime: z.string().trim().min(4).max(8).optional(),
  closeTime: z.string().trim().min(4).max(8).optional(),
  isCovered: z.boolean().optional(),
  supportsMotorcycle: z.boolean().optional(),
  hasCctv: z.boolean().optional(),
  hasPwdAccess: z.boolean().optional(),
  description: z.string().trim().min(5).optional(),
  instructions: z.string().trim().min(5).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const host = await requireHost();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateLotSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update data." },
        { status: 400 },
      );
    }

    const existing = await prisma.establishment.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Parking establishment not found." },
        { status: 404 },
      );
    }

    if (existing.hostId !== host.id) {
      return NextResponse.json(
        { error: "You can only manage your own parking establishments." },
        { status: 403 },
      );
    }

    if (existing.approvalStatus === EstablishmentApprovalStatus.SUSPENDED) {
      return NextResponse.json(
        {
          error:
            "This listing is suspended by SanPark Admin and cannot be edited until restored.",
        },
        { status: 403 },
      );
    }

    const data = parsed.data;
    const identityChanged =
      (data.name !== undefined && data.name !== existing.name) ||
      (data.area !== undefined && data.area !== existing.area) ||
      (data.address !== undefined && data.address !== existing.address) ||
      (data.lat !== undefined && data.lat !== existing.lat) ||
      (data.lng !== undefined && data.lng !== existing.lng);

    const requiresReview =
      identityChanged ||
      existing.approvalStatus === EstablishmentApprovalStatus.REJECTED;

    const updated = await prisma.establishment.update({
      where: { id },
      data: {
        ...data,
        ...(requiresReview
          ? {
              approvalStatus: EstablishmentApprovalStatus.PENDING,
              adminNote: null,
            }
          : {}),
      },
    });

    return NextResponse.json({
      establishment: updated,
      reReviewTriggered:
        requiresReview &&
        existing.approvalStatus !== EstablishmentApprovalStatus.PENDING,
    });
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
    console.error("PATCH /api/host/establishments/[id] error:", err);
    return NextResponse.json(
      { error: "Could not update parking establishment." },
      { status: 500 },
    );
  }
}
