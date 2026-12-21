import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { getSessionUser } from "@/lib/auth";
import { isEstablishmentPubliclyBookable } from "@/lib/platform";
import { prisma } from "@/lib/prisma";

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; imageId: string }> },
) {
  try {
    const { id, imageId } = await context.params;

    const image = await prisma.establishmentImage.findFirst({
      where: {
        id: imageId,
        establishmentId: id,
      },
      select: {
        fileName: true,
        mimeType: true,
        bytes: true,
        establishment: {
          select: {
            hostId: true,
            isActive: true,
            approvalStatus: true,
            deletedAt: true,
            host: {
              select: {
                accountStatus: true,
              },
            },
          },
        },
      },
    });

    if (!image) {
      return NextResponse.json({ error: "Image not found." }, { status: 404 });
    }

    const isPublic = isEstablishmentPubliclyBookable(image.establishment);
    if (!isPublic) {
      const user = await getSessionUser();
      const canView =
        user?.role === Role.ADMIN ||
        (user?.role === Role.HOST && image.establishment.hostId === user.id);
      if (!canView) {
        return NextResponse.json({ error: "Image not found." }, { status: 404 });
      }
    }

    const safeName = sanitizeFilename(image.fileName || "parking-lot-image");

    return new NextResponse(Buffer.from(image.bytes), {
      status: 200,
      headers: {
        "Content-Type": image.mimeType,
        "Content-Disposition": `inline; filename="${safeName}"`,
        "Cache-Control": isPublic
          ? "public, max-age=86400"
          : "private, no-store",
      },
    });
  } catch (err) {
    console.error(
      "GET /api/establishments/[id]/images/[imageId] error:",
      err,
    );
    return NextResponse.json(
      { error: "Could not load parking lot image." },
      { status: 500 },
    );
  }
}
