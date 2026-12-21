import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookingStatus, EstablishmentApprovalStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getPlatformConfig } from "@/lib/platform";
import { calculateBookingCommission } from "@/lib/settlement";
import {
  getActiveBookingCountsByEstablishment,
  getOccupiedSlotCounts,
  resolveBookingStatus,
  scheduleExpireStaleHolds,
} from "@/lib/availability";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { HostDashboardClient } from "@/components/HostDashboardClient";

export const dynamic = "force-dynamic";

export default async function HostPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login?next=/host");
  }

  if (user.role !== Role.HOST) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F5F5F7] text-[#0B0B0D]">
        <Navbar />
        <main className="mx-auto max-w-lg flex-1 px-4 py-16 text-center">
          <div className="rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm">
            <h1 className="font-display text-2xl font-bold text-[#0B0B0D]">
              Host access required
            </h1>
            <p className="mt-2 text-base text-zinc-600">
              You are currently signed in as a {user.role.toLowerCase()} ({user.email}). Please sign in with a Parking Host account to manage listings, check-ins, and payouts.
            </p>
            <Link
              href={user.role === Role.ADMIN ? "/admin" : "/explore"}
              className="mt-6 inline-flex min-h-[48px] items-center rounded-full bg-[#FE181A] px-6 py-2.5 text-base font-bold text-white hover:bg-[#D91012]"
            >
              {user.role === Role.ADMIN
                ? "Go to Admin Dashboard"
                : "Back to Find Parking"}
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  scheduleExpireStaleHolds();
  const now = new Date();
  const oneHourLater = new Date(now.getTime() + 60 * 60 * 1000);

  const [establishments, bookings, ledgerEntries, payoutRequests, config] =
    await Promise.all([
      prisma.establishment.findMany({
        where: { hostId: user.id, deletedAt: null },
        orderBy: { createdAt: "desc" },
        include: {
          images: {
            select: { id: true, fileName: true, sortOrder: true },
            orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          },
          _count: {
            select: { bookings: true },
          },
        },
      }),
      prisma.booking.findMany({
        where: {
          establishment: { hostId: user.id },
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              vehicleDetails: true,
              kycStatus: true,
            },
          },
          establishment: {
            select: {
              id: true,
              slug: true,
              name: true,
              area: true,
            },
          },
          payment: {
            select: {
              status: true,
              method: true,
              provider: true,
              amount: true,
              paidAt: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 150,
      }),
      prisma.hostLedgerEntry.findMany({
        where: { hostId: user.id },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.payoutRequest.findMany({
        where: { hostId: user.id },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      getPlatformConfig(),
    ]);

  const establishmentIds = establishments.map((l) => l.id);
  const [occupiedMap, activeBookingMap] =
    establishmentIds.length > 0
      ? await Promise.all([
          getOccupiedSlotCounts(now, oneHourLater, establishmentIds),
          getActiveBookingCountsByEstablishment(establishmentIds, prisma, now),
        ])
      : [new Map<string, number>(), new Map<string, number>()];

  const serializedLots = establishments.map((lot) => {
    const occupiedNow = occupiedMap.get(lot.id) ?? 0;
    return {
      id: lot.id,
      slug: lot.slug,
      name: lot.name,
      area: lot.area,
      address: lot.address,
      lat: lot.lat,
      lng: lot.lng,
      hourlyRate: lot.hourlyRate,
      motorcycleRate: lot.motorcycleRate,
      totalSlots: lot.totalSlots,
      openTime: lot.openTime,
      closeTime: lot.closeTime,
      isCovered: lot.isCovered,
      supportsMotorcycle: lot.supportsMotorcycle,
      hasCctv: lot.hasCctv,
      hasPwdAccess: lot.hasPwdAccess,
      isActive: lot.isActive,
      approvalStatus: lot.approvalStatus,
      adminNote: lot.adminNote,
      description: lot.description,
      instructions: lot.instructions,
      googleMapsUrl: lot.googleMapsUrl,
      driveUrl: lot.driveUrl,
      imageUrl: lot.imageUrl,
      images: lot.images.map((img) => ({
        id: img.id,
        fileName: img.fileName,
        url: `/api/establishments/${lot.id}/images/${img.id}`,
      })),
      occupiedNow,
      availableNow: Math.max(0, lot.totalSlots - occupiedNow),
      activeBookingCount: activeBookingMap.get(lot.id) ?? 0,
      totalBookingCount: lot._count.bookings,
    };
  });

  const serializedBookings = bookings.map((b) => ({
    id: b.id,
    referenceCode: b.referenceCode,
    plateNumber: b.plateNumber,
    vehicleType: b.vehicleType,
    startTime: b.startTime.toISOString(),
    endTime: b.endTime ? b.endTime.toISOString() : null,
    hours: b.hours,
    isOpenTime: b.isOpenTime,
    hourlyRateApplied: b.hourlyRateApplied,
    depositAmount: b.depositAmount,
    totalAmount: b.totalAmount,
    commissionRatePercent: b.commissionRatePercent,
    platformFeeAmount: b.platformFeeAmount,
    hostNetAmount: b.hostNetAmount,
    settledToHostAt: b.settledToHostAt ? b.settledToHostAt.toISOString() : null,
    cancelledByRole: b.cancelledByRole,
    disputeNote: b.disputeNote,
    checkedInAt: b.checkedInAt ? b.checkedInAt.toISOString() : null,
    checkedOutAt: b.checkedOutAt ? b.checkedOutAt.toISOString() : null,
    exitPaymentMethod: b.exitPaymentMethod,
    status: resolveBookingStatus(
      b.status,
      b.holdExpiresAt,
      now,
      b.isOpenTime,
      b.startTime,
    ),
    user: b.user,
    establishment: b.establishment,
    payment: b.payment
      ? {
          status: b.payment.status,
          method: b.payment.method,
          provider: b.payment.provider,
          amount: b.payment.amount,
          paidAt: b.payment.paidAt ? b.payment.paidAt.toISOString() : null,
        }
      : null,
  }));

  const pendingEarnings = serializedBookings
    .filter(
      (b) =>
        (b.status === BookingStatus.CONFIRMED ||
          b.status === BookingStatus.CHECKED_IN) &&
        b.payment?.status === "PAID",
    )
    .reduce(
      (sum, b) =>
        sum +
        calculateBookingCommission(b.totalAmount, b.commissionRatePercent)
          .hostNetAmount,
      0,
    );

  const totalNetEarned = serializedBookings
    .filter((b) => b.settledToHostAt !== null)
    .reduce((sum, b) => sum + b.hostNetAmount, 0);

  const activeApprovedLots = serializedLots.filter(
    (l) =>
      l.approvalStatus === EstablishmentApprovalStatus.APPROVED && l.isActive,
  );

  const metrics = {
    hostBalance: user.hostBalance,
    pendingEarnings,
    totalNetEarned,
    confirmedCount: serializedBookings.filter(
      (b) => b.status === BookingStatus.CONFIRMED,
    ).length,
    checkedInCount: serializedBookings.filter(
      (b) => b.status === BookingStatus.CHECKED_IN,
    ).length,
    totalCapacity: activeApprovedLots.reduce((s, l) => s + l.totalSlots, 0),
    totalOccupied: activeApprovedLots.reduce((s, l) => s + l.occupiedNow, 0),
    commissionRatePercent: config.commissionRatePercent,
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F7] text-[#0B0B0D]">
      <Navbar />
      <main className="flex-1 pb-24 md:pb-12">
        <Suspense fallback={null}>
          <HostDashboardClient
            initialMetrics={metrics}
            initialBookings={serializedBookings}
            initialLots={serializedLots}
            initialLedger={ledgerEntries.map((e) => ({
              ...e,
              createdAt: e.createdAt.toISOString(),
            }))}
            initialPayouts={payoutRequests.map((p) => ({
              ...p,
              processedAt: p.processedAt ? p.processedAt.toISOString() : null,
              createdAt: p.createdAt.toISOString(),
              updatedAt: p.updatedAt.toISOString(),
            }))}
          />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
