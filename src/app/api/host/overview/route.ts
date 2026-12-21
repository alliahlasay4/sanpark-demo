import { NextResponse } from "next/server";
import { BookingStatus, EstablishmentApprovalStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireHost } from "@/lib/auth";
import { getPlatformConfig } from "@/lib/platform";
import { calculateBookingCommission } from "@/lib/settlement";
import {
  getActiveBookingCountsByEstablishment,
  getOccupiedSlotCounts,
  resolveBookingStatus,
  scheduleExpireStaleHolds,
} from "@/lib/availability";

export async function GET() {
  try {
    const host = await requireHost();
    scheduleExpireStaleHolds();

    const now = new Date();
    const oneHourLater = new Date(now.getTime() + 60 * 60 * 1000);

    const [establishments, bookings, ledgerEntries, payoutRequests, config] =
      await Promise.all([
        prisma.establishment.findMany({
          where: { hostId: host.id, deletedAt: null },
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
            establishment: { hostId: host.id },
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
          where: { hostId: host.id },
          orderBy: { createdAt: "desc" },
          take: 100,
        }),
        prisma.payoutRequest.findMany({
          where: { hostId: host.id },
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
            getActiveBookingCountsByEstablishment(
              establishmentIds,
              prisma,
              now,
            ),
          ])
        : [new Map<string, number>(), new Map<string, number>()];

    const establishmentsWithOccupancy = establishments.map((lot) => {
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

    const normalizedBookings = bookings.map((b) => {
      const status = resolveBookingStatus(
        b.status,
        b.holdExpiresAt,
        now,
        b.isOpenTime,
        b.startTime,
      );
      return {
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
        settledToHostAt: b.settledToHostAt
          ? b.settledToHostAt.toISOString()
          : null,
        cancelledByRole: b.cancelledByRole,
        disputeNote: b.disputeNote,
        checkedInAt: b.checkedInAt ? b.checkedInAt.toISOString() : null,
        checkedOutAt: b.checkedOutAt ? b.checkedOutAt.toISOString() : null,
        exitPaymentMethod: b.exitPaymentMethod,
        status,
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
      };
    });

    const pendingEarnings = normalizedBookings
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

    const totalNetEarned = normalizedBookings
      .filter((b) => b.settledToHostAt !== null)
      .reduce((sum, b) => sum + b.hostNetAmount, 0);

    const activeApprovedLots = establishmentsWithOccupancy.filter(
      (l) =>
        l.approvalStatus === EstablishmentApprovalStatus.APPROVED && l.isActive,
    );

    const metrics = {
      hostBalance: host.hostBalance,
      pendingEarnings,
      totalNetEarned,
      confirmedCount: normalizedBookings.filter(
        (b) => b.status === BookingStatus.CONFIRMED,
      ).length,
      checkedInCount: normalizedBookings.filter(
        (b) => b.status === BookingStatus.CHECKED_IN,
      ).length,
      totalCapacity: activeApprovedLots.reduce((s, l) => s + l.totalSlots, 0),
      totalOccupied: activeApprovedLots.reduce((s, l) => s + l.occupiedNow, 0),
      commissionRatePercent: config.commissionRatePercent,
    };

    return NextResponse.json({
      metrics,
      establishments: establishmentsWithOccupancy,
      bookings: normalizedBookings,
      ledgerEntries: ledgerEntries.map((e) => ({
        ...e,
        createdAt: e.createdAt.toISOString(),
      })),
      payoutRequests: payoutRequests.map((p) => ({
        ...p,
        processedAt: p.processedAt ? p.processedAt.toISOString() : null,
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
      })),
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
    console.error("GET /api/host/overview error:", err);
    return NextResponse.json(
      { error: "Failed to load host overview." },
      { status: 500 },
    );
  }
}
