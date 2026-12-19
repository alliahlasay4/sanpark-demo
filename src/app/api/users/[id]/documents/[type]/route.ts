import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; type: string }> },
) {
  try {
    const sessionUser = await requireUser();
    const { id, type } = await context.params;
    const vehicleId = new URL(request.url).searchParams.get("vehicleId");

    const isOwnDriverDoc =
      sessionUser.role === Role.DRIVER && sessionUser.id === id;
    if (!isOwnDriverDoc && sessionUser.role !== Role.ADMIN) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    if (type !== "orcr" && type !== "license") {
      return NextResponse.json(
        { error: "Invalid document type." },
        { status: 400 },
      );
    }

    if (type === "orcr") {
      const vehicle = await prisma.vehicle.findFirst({
        where: vehicleId ? { id: vehicleId, userId: id } : { userId: id, isDefault: true },
        select: {
          orcrDocumentName: true,
          orcrDocumentMime: true,
          orcrDocumentBytes: true,
        },
      });

      if (vehicle?.orcrDocumentBytes && vehicle.orcrDocumentMime) {
        const safeName = sanitizeFilename(vehicle.orcrDocumentName ?? "orcr-document");
        return new NextResponse(Buffer.from(vehicle.orcrDocumentBytes), {
          status: 200,
          headers: {
            "Content-Type": vehicle.orcrDocumentMime,
            "Content-Disposition": `inline; filename="${safeName}"`,
            "Cache-Control": "private, no-store",
          },
        });
      }
    }

    const user = await prisma.user.findUnique({
      where: { id },
      select:
        type === "orcr"
          ? {
              orcrDocumentName: true,
              orcrDocumentMime: true,
              orcrDocumentBytes: true,
            }
          : {
              driversLicenseName: true,
              driversLicenseMime: true,
              driversLicenseBytes: true,
            },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const name =
      type === "orcr"
        ? (user as { orcrDocumentName: string | null }).orcrDocumentName
        : (user as { driversLicenseName: string | null }).driversLicenseName;
    const mime =
      type === "orcr"
        ? (user as { orcrDocumentMime: string | null }).orcrDocumentMime
        : (user as { driversLicenseMime: string | null }).driversLicenseMime;
    const bytes =
      type === "orcr"
        ? (user as { orcrDocumentBytes: Uint8Array | null }).orcrDocumentBytes
        : (user as { driversLicenseBytes: Uint8Array | null })
            .driversLicenseBytes;

    if (!bytes || !mime) {
      return NextResponse.json(
        { error: "Document not uploaded." },
        { status: 404 },
      );
    }

    const safeName = sanitizeFilename(
      name ?? (type === "orcr" ? "orcr-document" : "drivers-license"),
    );

    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": mime,
        "Content-Disposition": `inline; filename="${safeName}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Please log in." }, { status: 401 });
    }
    console.error("GET /api/users/[id]/documents/[type] error:", err);
    return NextResponse.json(
      { error: "Could not load document." },
      { status: 500 },
    );
  }
}
