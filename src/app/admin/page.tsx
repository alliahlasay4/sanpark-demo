import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  BookingStatus,
  EstablishmentApprovalStatus,
  KycStatus,
  PaymentStatus,
  PayoutStatus,
  Role,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getPlatformConfig } from "@/lib/platform";
import {
  getOccupiedSlotCounts,
  resolveBookingStatus,
  scheduleExpireStaleHolds,
} from "@/lib/availability";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login?next=/admin");
  }

  if (user.role !== Role.ADMIN) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F5F5F7] text-[#0B0B0D]">
        <Navbar />
        <main className="mx-auto max-w-lg flex-1 px-4 py-16 text-center">
          <div className="rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm">
            <h1 className="font-display text-2xl font-bold text-[#0B0B0D]">
              Admin access required
            </h1>
            <p className="mt-2 text-base text-zinc-600">
              You are currently signed in as a {user.role.toLowerCase()} ({user.email}). Please sign in with a platform administrator account to view this governance dashboard.
            </p>
            <Link
              href={user.role === Role.HOST ? "/host" : "/explore"}
              className="mt-6 inline-flex min-h-[48px] items-center rounded-full bg-[#FE181A] px-6 py-2.5 text-base font-bold text-white hover:bg-[#D91012]"
            >
              {user.role === Role.HOST
                ? "Go to Host Dashboard"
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

  const [
    bookings,
    establishments,
    paidAggregate,
    commissionAggregate,
    platformWithdrawalAggregate,
    platformWithdrawals,
    occupiedMap,
    kycDrivers,
    payoutRequests,
    users,
    config,
  ] = await Promise.all([
    prisma.booking.findMany({
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            kycStatus: true,
          },
        },
        establishment: {
          select: {
            id: true,
            name: true,
            area: true,
            host: { select: { id: true, name: true, email: true } },
          },
        },
        payment: {
          select: { status: true, method: true, amount: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 150,
    }),
    prisma.establishment.findMany({
      include: {
        host: {
          select: { id: true, name: true, email: true, accountStatus: true },
        },
        _count: {
          select: { bookings: true },
        },
      },
      orderBy: [{ approvalStatus: "asc" }, { createdAt: "desc" }],
    }),
    prisma.payment.aggregate({
      where: { status: PaymentStatus.PAID },
      _sum: { amount: true },
    }),
    prisma.booking.aggregate({
      where: { settledToHostAt: { not: null } },
      _sum: { platformFeeAmount: true },
    }),
    prisma.platformWithdrawal.aggregate({
      _sum: { amount: true },
    }),
    prisma.platformWithdrawal.findMany({
      include: {
        admin: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    getOccupiedSlotCounts(now, oneHourLater),
    prisma.user.findMany({
      where: { role: Role.DRIVER },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        licenseNumber: true,
        orcrDocumentName: true,
        driversLicenseName: true,
        documentsSubmittedAt: true,
        kycStatus: true,
        kycReviewedAt: true,
        kycRejectionReason: true,
        accountStatus: true,
        vehicles: {
          select: {
            id: true,
            vehicleType: true,
            details: true,
            plateNumber: true,
            orcrDocumentName: true,
            isDefault: true,
          },
        },
      },
      orderBy: [{ kycStatus: "asc" }, { createdAt: "desc" }],
    }),
    prisma.payoutRequest.findMany({
      include: {
        host: {
          select: { id: true, name: true, email: true, hostBalance: true },
        },
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 100,
    }),
    prisma.user.findMany({
      where: { role: { in: [Role.DRIVER, Role.HOST] } },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        accountStatus: true,
        kycStatus: true,
        walletBalance: true,
        hostBalance: true,
        createdAt: true,
        _count: {
          select: { bookings: true, establishments: true },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    getPlatformConfig(),
  ]);

  const upcomingByLot = new Map<string, number>();
  for (const b of bookings) {
    if (b.status === BookingStatus.CONFIRMED && b.startTime > now) {
      upcomingByLot.set(
        b.establishment.id,
        (upcomingByLot.get(b.establishment.id) ?? 0) + 1,
      );
    }
  }

  const establishmentsWithMeta = establishments.map((lot) => {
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
      occupiedNow,
      availableNow: Math.max(0, lot.totalSlots - occupiedNow),
      isActive: lot.isActive,
      approvalStatus: lot.approvalStatus,
      adminNote: lot.adminNote,
      deletedAt: lot.deletedAt ? lot.deletedAt.toISOString() : null,
      upcomingConfirmedCount: upcomingByLot.get(lot.id) ?? 0,
      host: lot.host,
      totalBookingsCount: lot._count.bookings,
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
    totalAmount: b.totalAmount,
    commissionRatePercent: b.commissionRatePercent,
    platformFeeAmount: b.platformFeeAmount,
    hostNetAmount: b.hostNetAmount,
    cancelledByRole: b.cancelledByRole,
    disputeNote: b.disputeNote,
    status: resolveBookingStatus(
      b.status,
      b.holdExpiresAt,
      now,
      b.isOpenTime,
      b.startTime,
    ),
    user: b.user,
    establishment: b.establishment,
    payment: b.payment,
  }));

  const activeApprovedLots = establishmentsWithMeta.filter(
    (l) =>
      l.deletedAt === null &&
      l.approvalStatus === EstablishmentApprovalStatus.APPROVED &&
      l.isActive,
  );

  const pendingPayoutItems = payoutRequests.filter(
    (p) => p.status === PayoutStatus.PENDING,
  );
  const pendingPayoutsAmount = pendingPayoutItems.reduce(
    (sum, p) => sum + p.amount,
    0,
  );
  const pendingPayoutHostsCount = new Set(
    pendingPayoutItems.map((p) => p.host.id),
  ).size;

  const totalPlatformCommission =
    commissionAggregate._sum.platformFeeAmount ?? 0;
  const totalPlatformWithdrawn = platformWithdrawalAggregate._sum.amount ?? 0;
  const availablePlatformCommission = Math.max(
    0,
    totalPlatformCommission - totalPlatformWithdrawn,
  );

  const metrics = {
    totalGmv: paidAggregate._sum.amount ?? 0,
    totalPlatformCommission,
    totalPlatformWithdrawn,
    availablePlatformCommission,
    pendingLotsCount: establishmentsWithMeta.filter(
      (l) =>
        l.deletedAt === null &&
        l.approvalStatus === EstablishmentApprovalStatus.PENDING,
    ).length,
    pendingKycCount: kycDrivers.filter((d) => d.kycStatus === KycStatus.PENDING)
      .length,
    pendingPayoutsCount: pendingPayoutItems.length,
    pendingPayoutsAmount,
    pendingPayoutHostsCount,
    activeLotsCount: activeApprovedLots.length,
    totalCapacity: activeApprovedLots.reduce((sum, l) => sum + l.totalSlots, 0),
    totalOccupied: activeApprovedLots.reduce(
      (sum, l) => sum + l.occupiedNow,
      0,
    ),
    commissionRatePercent: config.commissionRatePercent,
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F7] text-[#0B0B0D]">
      <Navbar />
      <main className="flex-1 pb-24 md:pb-12">
        <Suspense fallback={null}>
          <AdminDashboardClient
            initialMetrics={metrics}
            initialEstablishments={establishmentsWithMeta}
            initialKycDrivers={kycDrivers.map((d) => ({
              ...d,
              documentsSubmittedAt: d.documentsSubmittedAt
                ? d.documentsSubmittedAt.toISOString()
                : null,
              kycReviewedAt: d.kycReviewedAt
                ? d.kycReviewedAt.toISOString()
                : null,
            }))}
            initialBookings={serializedBookings}
            initialPayouts={payoutRequests.map((p) => ({
              ...p,
              processedAt: p.processedAt ? p.processedAt.toISOString() : null,
              createdAt: p.createdAt.toISOString(),
              updatedAt: p.updatedAt.toISOString(),
            }))}
            initialPlatformWithdrawals={platformWithdrawals.map((w) => ({
              ...w,
              createdAt: w.createdAt.toISOString(),
            }))}
            initialUsers={users.map((u) => ({
              ...u,
              role: u.role as "DRIVER" | "HOST",
              createdAt: u.createdAt.toISOString(),
            }))}
          />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
