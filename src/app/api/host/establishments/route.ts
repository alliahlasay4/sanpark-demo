import { NextResponse } from "next/server";
import { z } from "zod";
import { EstablishmentApprovalStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireHost } from "@/lib/auth";
import { MAX_LOT_IMAGES, validateUploadedImage } from "@/lib/documents";
import { getGoogleMapsDirectionsUrl, isValidHttpUrl } from "@/lib/format";
import { resolveGoogleMapsLocation } from "@/lib/maps";

const optionalUrlSchema = z
  .string()
  .trim()
  .optional()
  .transform((val) => (!val ? null : val))
  .refine((val) => val === null || isValidHttpUrl(val), {
    message: "Please enter a valid http(s) URL.",
  });

const createLotSchema = z.object({
  name: z.string().trim().min(3, "Lot name must be at least 3 characters."),
  area: z.string().trim().min(2, "Please provide an area or city."),
  address: z.string().trim().min(5, "Please provide the street address."),
  lat: z.coerce.number().min(4.5).max(21.5).optional(),
  lng: z.coerce.number().min(116.0).max(127.0).optional(),
  googleMapsUrl: optionalUrlSchema,
  driveUrl: optionalUrlSchema,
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
  instructions: z.string().trim().max(1000).optional().default(""),
});

function parseFormBool(value: FormDataEntryValue | null, fallback: boolean) {
  if (value === null) return fallback;
  return String(value).toLowerCase() === "true";
}

export async function POST(request: Request) {
  try {
    const host = await requireHost();
    const contentType = request.headers.get("content-type") ?? "";
    const isMultipart = contentType.includes("multipart/form-data");

    let rawBody: Record<string, unknown>;
    let uploadedPhotos: Array<{
      fileName: string;
      mimeType: string;
      bytes: Uint8Array<ArrayBuffer>;
    }> = [];
    let coverNewIndex = 0;

    if (isMultipart) {
      const formData = await request.formData();
      rawBody = {
        name: String(formData.get("name") ?? ""),
        area: String(formData.get("area") ?? ""),
        address: String(formData.get("address") ?? ""),
        ...(formData.get("lat") ? { lat: formData.get("lat") } : {}),
        ...(formData.get("lng") ? { lng: formData.get("lng") } : {}),
        googleMapsUrl: String(formData.get("googleMapsUrl") ?? ""),
        driveUrl: String(formData.get("driveUrl") ?? ""),
        hourlyRate: formData.get("hourlyRate"),
        motorcycleRate: formData.get("motorcycleRate"),
        totalSlots: formData.get("totalSlots"),
        openTime: String(formData.get("openTime") ?? "06:00"),
        closeTime: String(formData.get("closeTime") ?? "22:00"),
        isCovered: parseFormBool(formData.get("isCovered"), true),
        supportsMotorcycle: parseFormBool(
          formData.get("supportsMotorcycle"),
          true,
        ),
        hasCctv: parseFormBool(formData.get("hasCctv"), true),
        hasPwdAccess: parseFormBool(formData.get("hasPwdAccess"), false),
        description: String(formData.get("description") ?? ""),
        instructions: String(formData.get("instructions") ?? ""),
      };

      const rawCoverIndex = Number(formData.get("coverNewIndex") ?? "0");
      if (Number.isInteger(rawCoverIndex) && rawCoverIndex >= 0) {
        coverNewIndex = rawCoverIndex;
      }

      const photoEntries = formData
        .getAll("photos")
        .filter((e): e is File => e instanceof File && e.size > 0);

      if (photoEntries.length > MAX_LOT_IMAGES) {
        return NextResponse.json(
          { error: `You can upload up to ${MAX_LOT_IMAGES} photos per listing.` },
          { status: 400 },
        );
      }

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

    const parsed = createLotSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid lot details." },
        { status: 400 },
      );
    }

    let resolvedLat = parsed.data.lat;
    let resolvedLng = parsed.data.lng;
    let resolvedMapsUrl = parsed.data.googleMapsUrl;
    let resolvedDriveUrl = parsed.data.driveUrl;

    if (resolvedMapsUrl) {
      const resolved = await resolveGoogleMapsLocation(resolvedMapsUrl);
      if (!resolved.ok) {
        return NextResponse.json({ error: resolved.error }, { status: 400 });
      }
      resolvedLat = resolved.lat;
      resolvedLng = resolved.lng;
      resolvedMapsUrl = resolved.googleMapsUrl;
      resolvedDriveUrl = resolved.driveUrl;
    } else if (resolvedLat === undefined || resolvedLng === undefined) {
      return NextResponse.json(
        { error: "Please paste a Google Maps location link for this parking lot." },
        { status: 400 },
      );
    } else {
      resolvedDriveUrl =
        resolvedDriveUrl ?? getGoogleMapsDirectionsUrl(resolvedLat, resolvedLng);
    }

    if (uploadedPhotos.length > 1 && coverNewIndex > 0 && coverNewIndex < uploadedPhotos.length) {
      const [cover] = uploadedPhotos.splice(coverNewIndex, 1);
      uploadedPhotos.unshift(cover);
    }

    const baseSlug = parsed.data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const slug = `${baseSlug || "lot"}-${Date.now().toString().slice(-5)}`;

    const lot = await prisma.$transaction(async (tx) => {
      const created = await tx.establishment.create({
        data: {
          ...parsed.data,
          lat: resolvedLat,
          lng: resolvedLng,
          googleMapsUrl: resolvedMapsUrl,
          driveUrl: resolvedDriveUrl,
          hostId: host.id,
          slug,
          isActive: true,
          approvalStatus: EstablishmentApprovalStatus.PENDING,
          adminNote: null,
          imageUrl: "/lots/greenhills.svg",
        },
      });

      if (uploadedPhotos.length > 0) {
        const createdImages = [];
        for (let i = 0; i < uploadedPhotos.length; i += 1) {
          const img = await tx.establishmentImage.create({
            data: {
              establishmentId: created.id,
              fileName: uploadedPhotos[i].fileName,
              mimeType: uploadedPhotos[i].mimeType,
              bytes: uploadedPhotos[i].bytes,
              sortOrder: i,
            },
            select: { id: true, fileName: true, sortOrder: true },
          });
          createdImages.push(img);
        }

        const coverUrl = `/api/establishments/${created.id}/images/${createdImages[0].id}`;
        return tx.establishment.update({
          where: { id: created.id },
          data: { imageUrl: coverUrl },
        });
      }

      return created;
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
