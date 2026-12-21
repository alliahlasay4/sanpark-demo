import { NextResponse } from "next/server";
import { z } from "zod";
import { EstablishmentApprovalStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireHost } from "@/lib/auth";
import {
  countActiveBookingsForEstablishment,
  expireStaleHolds,
} from "@/lib/availability";
import { MAX_LOT_IMAGES, validateUploadedImage } from "@/lib/documents";
import { isValidHttpUrl } from "@/lib/format";
import { resolveGoogleMapsLocation } from "@/lib/maps";

const optionalUrlSchema = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === "") return null;
    return val;
  })
  .refine((val) => val === undefined || val === null || isValidHttpUrl(val), {
    message: "Please enter a valid http(s) URL.",
  });

const updateLotSchema = z.object({
  // Identity/location fields (trigger PENDING re-review when changed)
  name: z.string().trim().min(3).optional(),
  area: z.string().trim().min(2).optional(),
  address: z.string().trim().min(5).optional(),
  lat: z.coerce.number().min(4.5).max(21.5).optional(),
  lng: z.coerce.number().min(116.0).max(127.0).optional(),
  googleMapsUrl: optionalUrlSchema,
  // Operational fields (freely editable)
  driveUrl: optionalUrlSchema,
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
  instructions: z.string().trim().max(1000).optional(),
  isActive: z.boolean().optional(),
});

function parseOptionalBool(value: FormDataEntryValue | null): boolean | undefined {
  if (value === null) return undefined;
  return String(value).toLowerCase() === "true";
}

function parseOptionalString(value: FormDataEntryValue | null): string | undefined {
  if (value === null) return undefined;
  return String(value);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const host = await requireHost();
    const { id } = await context.params;
    const contentType = request.headers.get("content-type") ?? "";
    const isMultipart = contentType.includes("multipart/form-data");

    let rawBody: Record<string, unknown>;
    let removeImageIds: string[] = [];
    let coverImageId: string | null = null;
    let coverNewIndex: number | null = null;
    let uploadedPhotos: Array<{
      fileName: string;
      mimeType: string;
      bytes: Uint8Array<ArrayBuffer>;
    }> = [];

    if (isMultipart) {
      const formData = await request.formData();
      rawBody = {
        name: parseOptionalString(formData.get("name")),
        area: parseOptionalString(formData.get("area")),
        address: parseOptionalString(formData.get("address")),
        lat: formData.get("lat") ?? undefined,
        lng: formData.get("lng") ?? undefined,
        googleMapsUrl: parseOptionalString(formData.get("googleMapsUrl")),
        driveUrl: parseOptionalString(formData.get("driveUrl")),
        hourlyRate: formData.get("hourlyRate") ?? undefined,
        motorcycleRate: formData.get("motorcycleRate") ?? undefined,
        totalSlots: formData.get("totalSlots") ?? undefined,
        openTime: parseOptionalString(formData.get("openTime")),
        closeTime: parseOptionalString(formData.get("closeTime")),
        isCovered: parseOptionalBool(formData.get("isCovered")),
        supportsMotorcycle: parseOptionalBool(formData.get("supportsMotorcycle")),
        hasCctv: parseOptionalBool(formData.get("hasCctv")),
        hasPwdAccess: parseOptionalBool(formData.get("hasPwdAccess")),
        description: parseOptionalString(formData.get("description")),
        instructions: parseOptionalString(formData.get("instructions")),
        isActive: parseOptionalBool(formData.get("isActive")),
      };

      const rawRemoveIds = formData.get("removeImageIds");
      if (typeof rawRemoveIds === "string" && rawRemoveIds.trim()) {
        try {
          const parsedIds = JSON.parse(rawRemoveIds);
          if (Array.isArray(parsedIds)) {
            removeImageIds = parsedIds.filter(
              (item): item is string => typeof item === "string",
            );
          }
        } catch {
          return NextResponse.json(
            { error: "Invalid image removal list." },
            { status: 400 },
          );
        }
      }

      const rawCoverId = formData.get("coverImageId");
      if (typeof rawCoverId === "string" && rawCoverId.trim()) {
        coverImageId = rawCoverId.trim();
      }

      const rawCoverNewIndex = formData.get("coverNewIndex");
      if (typeof rawCoverNewIndex === "string" && rawCoverNewIndex.trim() !== "") {
        const idx = Number(rawCoverNewIndex);
        if (Number.isInteger(idx) && idx >= 0) {
          coverNewIndex = idx;
        }
      }

      const photoEntries = formData
        .getAll("photos")
        .filter((e): e is File => e instanceof File && e.size > 0);

      const prepared: typeof uploadedPhotos = [];
      for (const file of photoEntries) {
        const check = validateUploadedImage(file, `photo "${file.name}"`);
        if (!check.ok) {
          return NextResponse.json({ error: check.error }, { status: 400 });
        }
        prepared.push({
          fileName: check.file.name,
          mimeType: check.mime,
          bytes: new Uint8Array(await check.file.arrayBuffer()),
        });
      }
      uploadedPhotos = prepared;
    } else {
      rawBody = await request.json();
    }

    const parsed = updateLotSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update data." },
        { status: 400 },
      );
    }

    const existing = await prisma.establishment.findUnique({ where: { id } });
    if (!existing || existing.deletedAt !== null) {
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

    if (isMultipart) {
      const existingImages = await prisma.establishmentImage.findMany({
        where: { establishmentId: id },
        select: { id: true },
      });
      const removeSet = new Set(removeImageIds);
      const survivingCount = existingImages.filter(
        (img) => !removeSet.has(img.id),
      ).length;

      if (survivingCount + uploadedPhotos.length > MAX_LOT_IMAGES) {
        return NextResponse.json(
          { error: `You can keep up to ${MAX_LOT_IMAGES} photos per listing.` },
          { status: 400 },
        );
      }
    }

    const data = { ...parsed.data };

    // If a new Google Maps link is provided, automatically extract lat/lng & build driveUrl
    if (
      data.googleMapsUrl &&
      data.googleMapsUrl !== existing.googleMapsUrl
    ) {
      const resolved = await resolveGoogleMapsLocation(data.googleMapsUrl);
      if (!resolved.ok) {
        return NextResponse.json({ error: resolved.error }, { status: 400 });
      }
      data.lat = resolved.lat;
      data.lng = resolved.lng;
      data.googleMapsUrl = resolved.googleMapsUrl;
      data.driveUrl = resolved.driveUrl;
    }

    const identityChanged =
      (data.name !== undefined && data.name !== existing.name) ||
      (data.area !== undefined && data.area !== existing.area) ||
      (data.address !== undefined && data.address !== existing.address) ||
      (data.lat !== undefined && data.lat !== existing.lat) ||
      (data.lng !== undefined && data.lng !== existing.lng) ||
      (data.googleMapsUrl !== undefined &&
        data.googleMapsUrl !== existing.googleMapsUrl);

    const requiresReview =
      identityChanged ||
      existing.approvalStatus === EstablishmentApprovalStatus.REJECTED;

    const updated = await prisma.$transaction(async (tx) => {
      let nextImageUrl: string | undefined;

      if (isMultipart) {
        if (removeImageIds.length > 0) {
          await tx.establishmentImage.deleteMany({
            where: {
              establishmentId: id,
              id: { in: removeImageIds },
            },
          });
        }

        const createdNewIds: string[] = [];
        for (let i = 0; i < uploadedPhotos.length; i += 1) {
          const createdImg = await tx.establishmentImage.create({
            data: {
              establishmentId: id,
              fileName: uploadedPhotos[i].fileName,
              mimeType: uploadedPhotos[i].mimeType,
              bytes: uploadedPhotos[i].bytes,
              sortOrder: 1000 + i,
            },
            select: { id: true },
          });
          createdNewIds.push(createdImg.id);
        }

        const remaining = await tx.establishmentImage.findMany({
          where: { establishmentId: id },
          select: { id: true, sortOrder: true },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        });

        const targetCoverId =
          coverNewIndex !== null && createdNewIds[coverNewIndex]
            ? createdNewIds[coverNewIndex]
            : coverImageId;

        let ordered = remaining;
        if (targetCoverId) {
          const idx = remaining.findIndex((img) => img.id === targetCoverId);
          if (idx > 0) {
            const copy = [...remaining];
            const [picked] = copy.splice(idx, 1);
            copy.unshift(picked);
            ordered = copy;
          }
        }

        for (let i = 0; i < ordered.length; i += 1) {
          if (ordered[i].sortOrder !== i) {
            await tx.establishmentImage.update({
              where: { id: ordered[i].id },
              data: { sortOrder: i },
            });
          }
        }

        if (ordered.length > 0) {
          nextImageUrl = `/api/establishments/${id}/images/${ordered[0].id}`;
        } else if (existing.imageUrl.startsWith("/api/establishments/")) {
          nextImageUrl = "/lots/greenhills.svg";
        }
      }

      return tx.establishment.update({
        where: { id },
        data: {
          ...data,
          ...(nextImageUrl !== undefined ? { imageUrl: nextImageUrl } : {}),
          ...(requiresReview
            ? {
                approvalStatus: EstablishmentApprovalStatus.PENDING,
                adminNote: null,
              }
            : {}),
        },
      });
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

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const host = await requireHost();
    const { id } = await context.params;

    const result = await prisma.$transaction(async (tx) => {
      await expireStaleHolds(tx);

      const existing = await tx.establishment.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          hostId: true,
          approvalStatus: true,
          deletedAt: true,
        },
      });

      if (!existing || existing.deletedAt !== null) {
        return { error: "NOT_FOUND" as const };
      }

      if (existing.hostId !== host.id) {
        return { error: "NOT_OWNER" as const };
      }

      if (existing.approvalStatus === EstablishmentApprovalStatus.SUSPENDED) {
        return { error: "SUSPENDED" as const };
      }

      const activeBookingCount = await countActiveBookingsForEstablishment(
        id,
        tx,
        new Date(),
      );
      if (activeBookingCount > 0) {
        return { error: "ACTIVE_BOOKINGS" as const, activeBookingCount };
      }

      const totalBookings = await tx.booking.count({
        where: { establishmentId: id },
      });

      if (totalBookings === 0) {
        await tx.establishment.delete({ where: { id } });
        return {
          ok: true as const,
          mode: "hard" as const,
          id,
          name: existing.name,
        };
      }

      const deletedAt = new Date();
      await tx.establishment.update({
        where: { id },
        data: { deletedAt, isActive: false },
      });
      return {
        ok: true as const,
        mode: "soft" as const,
        id,
        name: existing.name,
        deletedAt: deletedAt.toISOString(),
      };
    });

    if ("error" in result) {
      if (result.error === "NOT_FOUND") {
        return NextResponse.json(
          { error: "Parking establishment not found." },
          { status: 404 },
        );
      }
      if (result.error === "NOT_OWNER") {
        return NextResponse.json(
          { error: "You can only manage your own parking establishments." },
          { status: 403 },
        );
      }
      if (result.error === "SUSPENDED") {
        return NextResponse.json(
          {
            error:
              "This listing is suspended by SanPark Admin and cannot be deleted.",
          },
          { status: 403 },
        );
      }
      return NextResponse.json(
        {
          error: `Cannot delete this lot while it has ${result.activeBookingCount} active or upcoming booking${result.activeBookingCount === 1 ? "" : "s"}. Finish or cancel them in the Gate tab first, or pause the lot to stop new bookings.`,
          activeBookingCount: result.activeBookingCount,
        },
        { status: 409 },
      );
    }

    return NextResponse.json(result);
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
    console.error("DELETE /api/host/establishments/[id] error:", err);
    return NextResponse.json(
      { error: "Could not delete parking establishment." },
      { status: 500 },
    );
  }
}
