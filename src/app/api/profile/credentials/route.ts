import { NextResponse } from "next/server";
import { z } from "zod";
import { KycStatus } from "@prisma/client";
import { requireDriver } from "@/lib/auth";
import { validateUploadedDocument } from "@/lib/documents";
import { prisma } from "@/lib/prisma";

const licenseSchema = z
  .string()
  .trim()
  .transform((val) => val.toUpperCase().replace(/\s+/g, ""))
  .refine(
    (val) => /^[A-Z0-9][A-Z0-9-]{4,18}[A-Z0-9]$/.test(val),
    "Please enter a valid driver's license number (e.g. N01-23-456789).",
  );

export async function PATCH(request: Request) {
  try {
    const user = await requireDriver();
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.json(
        { error: "Expected multipart form data." },
        { status: 400 },
      );
    }

    const formData = await request.formData();
    const parsedLicense = licenseSchema.safeParse(
      String(formData.get("licenseNumber") ?? ""),
    );
    if (!parsedLicense.success) {
      return NextResponse.json(
        {
          error:
            parsedLicense.error.issues[0]?.message ??
            "Invalid driver's license number.",
        },
        { status: 400 },
      );
    }

    const orcrEntry = formData.get("orcrDocument");
    const licenseEntry = formData.get("driversLicense");

    const data: {
      licenseNumber: string;
      orcrDocumentName?: string;
      orcrDocumentMime?: string;
      orcrDocumentBytes?: Uint8Array<ArrayBuffer>;
      driversLicenseName?: string;
      driversLicenseMime?: string;
      driversLicenseBytes?: Uint8Array<ArrayBuffer>;
      documentsSubmittedAt?: Date;
      kycStatus?: KycStatus;
      kycRejectionReason?: string | null;
      kycReviewedAt?: Date | null;
    } = {
      licenseNumber: parsedLicense.data,
    };

    let uploadedNewFile = false;

    if (orcrEntry instanceof File && orcrEntry.size > 0) {
      const check = validateUploadedDocument(orcrEntry, "OR/CR document");
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      data.orcrDocumentName = check.file.name;
      data.orcrDocumentMime = check.mime;
      data.orcrDocumentBytes = new Uint8Array(await check.file.arrayBuffer());
      data.documentsSubmittedAt = new Date();
      uploadedNewFile = true;
    }

    if (licenseEntry instanceof File && licenseEntry.size > 0) {
      const check = validateUploadedDocument(licenseEntry, "driver's license");
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      data.driversLicenseName = check.file.name;
      data.driversLicenseMime = check.mime;
      data.driversLicenseBytes = new Uint8Array(await check.file.arrayBuffer());
      data.documentsSubmittedAt = new Date();
      uploadedNewFile = true;
    }

    if (uploadedNewFile) {
      data.kycStatus = KycStatus.PENDING;
      data.kycRejectionReason = null;
      data.kycReviewedAt = null;
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data,
      select: {
        licenseNumber: true,
        orcrDocumentName: true,
        driversLicenseName: true,
        kycStatus: true,
        kycRejectionReason: true,
      },
    });

    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "UNAUTHORIZED") {
        return NextResponse.json({ error: "Please log in." }, { status: 401 });
      }
      if (err.message === "FORBIDDEN") {
        return NextResponse.json(
          { error: "Driver account required." },
          { status: 403 },
        );
      }
    }
    console.error("PATCH /api/profile/credentials error:", err);
    return NextResponse.json(
      { error: "Could not update driver credentials." },
      { status: 500 },
    );
  }
}
