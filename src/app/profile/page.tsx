import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ProfileClient, ProfileVehicle } from "@/components/ProfileClient";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login?next=/profile");
  }
  if (user.role === Role.HOST) {
    redirect("/host");
  }
  if (user.role === Role.ADMIN) {
    redirect("/admin");
  }

  let vehicles = await prisma.vehicle.findMany({
    where: { userId: user.id },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    select: {
      id: true,
      vehicleType: true,
      details: true,
      plateNumber: true,
      orcrDocumentName: true,
      isDefault: true,
    },
  });

  // Backfill primary vehicle for accounts created before multi-vehicle support
  if (vehicles.length === 0 && (user.defaultPlateNumber || user.vehicleDetails)) {
    const legacy = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        orcrDocumentName: true,
        orcrDocumentMime: true,
        orcrDocumentBytes: true,
      },
    });
    const created = await prisma.vehicle.create({
      data: {
        userId: user.id,
        vehicleType: user.defaultVehicleType,
        details: user.vehicleDetails ?? "Primary Vehicle",
        plateNumber: user.defaultPlateNumber ?? "UNSET",
        orcrDocumentName: legacy?.orcrDocumentName ?? null,
        orcrDocumentMime: legacy?.orcrDocumentMime ?? null,
        orcrDocumentBytes: legacy?.orcrDocumentBytes ?? null,
        isDefault: true,
      },
      select: {
        id: true,
        vehicleType: true,
        details: true,
        plateNumber: true,
        orcrDocumentName: true,
        isDefault: true,
      },
    });
    vehicles = [created];
  }

  const serializedVehicles: ProfileVehicle[] = vehicles.map((v) => ({
    id: v.id,
    vehicleType: v.vehicleType,
    details: v.details,
    plateNumber: v.plateNumber,
    orcrDocumentName: v.orcrDocumentName,
    isDefault: v.isDefault,
  }));

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F7] text-[#0B0B0D]">
      <Navbar />
      <main className="flex-1 pb-24 md:pb-12">
        <ProfileClient
          user={{
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            licenseNumber: user.licenseNumber,
            orcrDocumentName: user.orcrDocumentName,
            driversLicenseName: user.driversLicenseName,
            kycStatus: user.kycStatus,
            kycRejectionReason: user.kycRejectionReason,
          }}
          initialVehicles={serializedVehicles}
        />
      </main>
      <Footer />
    </div>
  );
}
