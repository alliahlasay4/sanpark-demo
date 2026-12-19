import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import {
  resolveBookingStatus,
  scheduleExpireStaleHolds,
} from "@/lib/availability";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { BookingsListClient } from "@/components/BookingsListClient";

export const dynamic = "force-dynamic";

export default async function BookingsPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login?next=/bookings");
  }
  if (user.role === Role.HOST) {
    redirect("/host");
  }
  if (user.role === Role.ADMIN) {
    redirect("/admin");
  }

  scheduleExpireStaleHolds();
  const now = new Date();

  const bookings = await prisma.booking.findMany({
    where: { userId: user.id },
    include: {
      establishment: {
        select: {
          id: true,
          slug: true,
          name: true,
          area: true,
          address: true,
          lat: true,
          lng: true,
          isCovered: true,
          supportsMotorcycle: true,
          hasCctv: true,
          hasPwdAccess: true,
        },
      },
      payment: {
        select: { status: true, method: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const serialized = bookings.map((b) => ({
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
    checkedOutAt: b.checkedOutAt ? b.checkedOutAt.toISOString() : null,
    exitPaymentMethod: b.exitPaymentMethod,
    status: resolveBookingStatus(
      b.status,
      b.holdExpiresAt,
      now,
      b.isOpenTime,
      b.startTime,
    ),
    establishment: b.establishment,
    payment: b.payment,
  }));

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F7] text-[#0B0B0D]">
      <Navbar />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B0B0D] sm:text-3xl">
          My Parking Passes
        </h1>
        <p className="mt-1 text-base text-zinc-600">
          View your active timers, QR gate passes, receipts, and upcoming reservations.
        </p>

        <div className="mt-6">
          <BookingsListClient bookings={serialized} />
        </div>
      </main>
      <Footer />
    </div>
  );
}
