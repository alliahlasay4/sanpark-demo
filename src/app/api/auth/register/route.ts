import { NextResponse } from "next/server";
import { z } from "zod";
import { AccountStatus, KycStatus, Role, VehicleType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { validateUploadedDocument } from "@/lib/documents";

const hostRegisterSchema = z.object({
  role: z.literal(Role.HOST),
  name: z.string().trim().min(2, "Please enter your full name."),
  email: z.string().trim().email("Please enter a valid email address."),
  phone: z.string().trim().optional(),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters long."),
});

const driverRegisterSchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name."),
  email: z.string().trim().email("Please enter a valid email address."),
  phone: z.string().trim().optional(),
  defaultVehicleType: z.enum([VehicleType.CAR, VehicleType.MOTORCYCLE]),
  vehicleDetails: z
    .string()
    .trim()
    .min(2, "Please enter your vehicle make and model (e.g. Toyota Vios)."),
  defaultPlateNumber: z
    .string()
    .trim()
    .transform((val) => val.toUpperCase().replace(/\s+/g, " "))
    .refine(
      (val) => /^[A-Z0-9][A-Z0-9\s-]{2,10}[A-Z0-9]$/.test(val),
      "Please enter a valid vehicle plate number (e.g. NAA 4821).",
    ),
  licenseNumber: z
    .string()
    .trim()
    .transform((val) => val.toUpperCase().replace(/\s+/g, ""))
    .refine(
      (val) => /^[A-Z0-9][A-Z0-9-]{4,18}[A-Z0-9]$/.test(val),
      "Please enter a valid driver's license number (e.g. N01-23-456789).",
    ),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters long."),
});

async function handleHostRegistration(raw: {
  role: string;
  name: string;
  email: string;
  phone: string;
  password: string;
}) {
  const parsed = hostRegisterSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input." },
      { status: 400 },
    );
  }

  const email = parsed.data.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json(
      { error: "An account with this email already exists." },
      { status: 409 },
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const user = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email,
      phone: parsed.data.phone || null,
      passwordHash,
      role: Role.HOST,
      accountStatus: AccountStatus.ACTIVE,
      kycStatus: KycStatus.VERIFIED,
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
    },
  });

  await setSessionCookie({
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });

  return NextResponse.json({ user }, { status: 201 });
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";

    // JSON host registration path
    if (contentType.includes("application/json")) {
      const body = (await request.json().catch(() => ({}))) as Record<
        string,
        unknown
      >;
      if (body.role !== Role.HOST) {
        return NextResponse.json(
          {
            error:
              "Driver registration requires multipart form data with your OR/CR and driver's license.",
          },
          { status: 400 },
        );
      }

      return handleHostRegistration({
        role: String(body.role ?? ""),
        name: String(body.name ?? ""),
        email: String(body.email ?? ""),
        phone: String(body.phone ?? ""),
        password: String(body.password ?? ""),
      });
    }

    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.json(
        {
          error:
            "Registration requires multipart form data for drivers or JSON with role=HOST for parking hosts.",
        },
        { status: 400 },
      );
    }

    const formData = await request.formData();
    const requestedRole = String(formData.get("role") ?? Role.DRIVER);

    if (requestedRole === Role.ADMIN) {
      return NextResponse.json(
        { error: "Cannot self-register an administrator account." },
        { status: 403 },
      );
    }

    if (requestedRole === Role.HOST) {
      return handleHostRegistration({
        role: Role.HOST,
        name: String(formData.get("name") ?? ""),
        email: String(formData.get("email") ?? ""),
        phone: String(formData.get("phone") ?? ""),
        password: String(formData.get("password") ?? ""),
      });
    }

    const rawFields = {
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      phone: String(formData.get("phone") ?? ""),
      defaultVehicleType: String(
        formData.get("defaultVehicleType") ?? VehicleType.CAR,
      ),
      vehicleDetails: String(formData.get("vehicleDetails") ?? ""),
      defaultPlateNumber: String(formData.get("defaultPlateNumber") ?? ""),
      licenseNumber: String(formData.get("licenseNumber") ?? ""),
      password: String(formData.get("password") ?? ""),
    };

    const parsed = driverRegisterSchema.safeParse(rawFields);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input." },
        { status: 400 },
      );
    }

    const orcrCheck = validateUploadedDocument(
      formData.get("orcrDocument"),
      "OR/CR document",
    );
    if (!orcrCheck.ok) {
      return NextResponse.json({ error: orcrCheck.error }, { status: 400 });
    }

    const licenseCheck = validateUploadedDocument(
      formData.get("driversLicense"),
      "driver's license",
    );
    if (!licenseCheck.ok) {
      return NextResponse.json({ error: licenseCheck.error }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 },
      );
    }

    const [passwordHash, orcrArrayBuffer, licenseArrayBuffer] =
      await Promise.all([
        hashPassword(parsed.data.password),
        orcrCheck.file.arrayBuffer(),
        licenseCheck.file.arrayBuffer(),
      ]);

    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email,
        phone: parsed.data.phone || null,
        defaultVehicleType: parsed.data.defaultVehicleType,
        vehicleDetails: parsed.data.vehicleDetails,
        defaultPlateNumber: parsed.data.defaultPlateNumber,
        licenseNumber: parsed.data.licenseNumber,
        orcrDocumentName: orcrCheck.file.name,
        orcrDocumentMime: orcrCheck.mime,
        orcrDocumentBytes: Buffer.from(orcrArrayBuffer),
        driversLicenseName: licenseCheck.file.name,
        driversLicenseMime: licenseCheck.mime,
        driversLicenseBytes: Buffer.from(licenseArrayBuffer),
        documentsSubmittedAt: new Date(),
        kycStatus: KycStatus.PENDING,
        accountStatus: AccountStatus.ACTIVE,
        passwordHash,
        role: Role.DRIVER,
        vehicles: {
          create: {
            vehicleType: parsed.data.defaultVehicleType,
            details: parsed.data.vehicleDetails,
            plateNumber: parsed.data.defaultPlateNumber,
            orcrDocumentName: orcrCheck.file.name,
            orcrDocumentMime: orcrCheck.mime,
            orcrDocumentBytes: Buffer.from(orcrArrayBuffer),
            isDefault: true,
          },
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        kycStatus: true,
        defaultPlateNumber: true,
        defaultVehicleType: true,
        vehicleDetails: true,
        licenseNumber: true,
        orcrDocumentName: true,
        driversLicenseName: true,
        documentsSubmittedAt: true,
      },
    });

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Could not create account. Please try again." },
      { status: 500 },
    );
  }
}
