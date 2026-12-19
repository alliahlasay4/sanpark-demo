import { notFound, redirect } from "next/navigation";
import { BookingStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import {
  resolveBookingStatus,
  scheduleExpireStaleHolds,
} from "@/lib/availability";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { CheckoutClient } from "@/components/CheckoutClient";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ bookingId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role === Role.HOST) {
    redirect("/host");
  }
  if (user.role === Role.ADMIN) {
    redirect("/admin");
  }

  scheduleExpireStaleHolds();
  const [{ bookingId }, sp] = await Promise.all([params, searchParams]);
  const cancelledFlag = sp.cancelled === "1";

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      establishment: {
        select: { name: true, address: true, slug: true },
      },
      payment: {
        select: { provider: true, checkoutUrl: true, status: true },
      },
    },
  });

  if (!booking) {
    notFound();
  }

  if (booking.userId !== user.id) {
    redirect("/bookings");
  }

  const effectiveStatus = resolveBookingStatus(
    booking.status,
    booking.holdExpiresAt,
  );

  if (
    effectiveStatus === BookingStatus.CONFIRMED ||
    effectiveStatus === BookingStatus.CHECKED_IN
  ) {
    redirect(`/bookings/${booking.id}`);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F7] text-[#0B0B0D]">
      <Navbar />
      <main className="flex-1">
        <CheckoutClient
          cancelledFlag={cancelledFlag}
          walletBalance={user.walletBalance}
          booking={{
            id: booking.id,
            referenceCode: booking.referenceCode,
            plateNumber: booking.plateNumber,
            vehicleType: booking.vehicleType,
            startTime: booking.startTime.toISOString(),
            endTime: booking.endTime ? booking.endTime.toISOString() : null,
            hours: booking.hours,
            isOpenTime: booking.isOpenTime,
            depositAmount: booking.depositAmount,
            totalAmount: booking.totalAmount,
            status: effectiveStatus,
            holdExpiresAt: booking.holdExpiresAt?.toISOString() ?? null,
            establishment: booking.establishment,
            payment: booking.payment,
          }}
        />
      </main>
      <Footer />
    </div>
  );
}
