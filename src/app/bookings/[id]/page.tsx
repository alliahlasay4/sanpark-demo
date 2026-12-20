import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { BookingPassClient } from "@/components/BookingPassClient";

export const dynamic = "force-dynamic";

export default async function BookingPassPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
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

  const { id } = await params;
  const sp = await searchParams;
  const justPaid = sp.paid === "1";

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      establishment: true,
      payment: true,
    },
  });

  if (!booking) {
    notFound();
  }

  if (booking.userId !== user.id) {
    redirect("/bookings");
  }

  const qrDataUrl = await QRCode.toDataURL(
    JSON.stringify({
      ref: booking.referenceCode,
      plate: booking.plateNumber,
      lot: booking.establishment.name,
    }),
    { width: 260, margin: 1 },
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F7] text-[#0B0B0D]">
      <Navbar />
      <main className="flex-1">
        <BookingPassClient
          justPaid={justPaid}
          qrDataUrl={qrDataUrl}
          booking={{
            id: booking.id,
            referenceCode: booking.referenceCode,
            plateNumber: booking.plateNumber,
            vehicleType: booking.vehicleType,
            startTime: booking.startTime.toISOString(),
            endTime: booking.endTime ? booking.endTime.toISOString() : null,
            hours: booking.hours,
            isOpenTime: booking.isOpenTime,
            hourlyRateApplied: booking.hourlyRateApplied,
            depositAmount: booking.depositAmount,
            totalAmount: booking.totalAmount,
            checkedOutAt: booking.checkedOutAt
              ? booking.checkedOutAt.toISOString()
              : null,
            exitPaymentMethod: booking.exitPaymentMethod,
            status: booking.status,
            establishment: {
              name: booking.establishment.name,
              address: booking.establishment.address,
              area: booking.establishment.area,
              lat: booking.establishment.lat,
              lng: booking.establishment.lng,
              driveUrl: booking.establishment.driveUrl,
              instructions: booking.establishment.instructions,
              openTime: booking.establishment.openTime,
              closeTime: booking.establishment.closeTime,
            },
            payment: booking.payment
              ? {
                  provider: booking.payment.provider,
                  method: booking.payment.method,
                  status: booking.payment.status,
                  paidAt: booking.payment.paidAt?.toISOString() ?? null,
                }
              : null,
          }}
        />
      </main>
      <Footer />
    </div>
  );
}
