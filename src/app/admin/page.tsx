import Link from "next/link";
import { redirect } from "next/navigation";
import { BookingStatus, PaymentStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { expireStaleHolds, getOccupiedSlotCount } from "@/lib/availability";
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
              You are currently signed in as a driver ({user.email}). Log out and use the Demo Admin account to view the establishment dashboard.
            </p>
            <Link
              href="/explore"
              className="mt-6 inline-flex min-h-[48px] items-center rounded-full bg-[#FE181A] px-6 py-2.5 text-base font-bold text-white hover:bg-[#D91012]"
            >
              Back to Find Parking
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  await expireStaleHolds();
  const now = new Date();
  const oneHourLater = new Date(now.getTime() + 60 * 60 * 1000);

  const [bookings, establishments, paidPayments] = await Promise.all([
    prisma.booking.findMany({
      include: {
        user: { select: { name: true, email: true } },
        establishment: { select: { id: true, name: true, area: true } },
        payment: { select: { status: true, method: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.establishment.findMany({
      orderBy: { name: "asc" },
    }),
    prisma.payment.findMany({
      where: { status: PaymentStatus.PAID },
      select: { amount: true },
    }),
  ]);

  const lotsWithOccupancy = await Promise.all(
    establishments.map(async (lot) => {
      const occupiedNow = await getOccupiedSlotCount(
        lot.id,
        now,
        oneHourLater,
      );
      return {
        id: lot.id,
        name: lot.name,
        area: lot.area,
        hourlyRate: lot.hourlyRate,
        motorcycleRate: lot.motorcycleRate,
        totalSlots: lot.totalSlots,
        occupiedNow,
        availableNow: Math.max(0, lot.totalSlots - occupiedNow),
        isActive: lot.isActive,
        isCovered: lot.isCovered,
      };
    }),
  );

  const metrics = {
    confirmedCount: bookings.filter((b) => b.status === BookingStatus.CONFIRMED)
      .length,
    checkedInCount: bookings.filter(
      (b) => b.status === BookingStatus.CHECKED_IN,
    ).length,
    totalRevenue: paidPayments.reduce((sum, p) => sum + p.amount, 0),
    totalCapacity: establishments
      .filter((l) => l.isActive)
      .reduce((sum, l) => sum + l.totalSlots, 0),
    totalOccupied: lotsWithOccupancy
      .filter((l) => l.isActive)
      .reduce((sum, l) => sum + l.occupiedNow, 0),
  };

  const serializedBookings = bookings.map((b) => ({
    id: b.id,
    referenceCode: b.referenceCode,
    plateNumber: b.plateNumber,
    vehicleType: b.vehicleType,
    startTime: b.startTime.toISOString(),
    endTime: b.endTime.toISOString(),
    totalAmount: b.totalAmount,
    status: b.status,
    user: b.user,
    establishment: b.establishment,
    payment: b.payment,
  }));

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F7] text-[#0B0B0D]">
      <Navbar />
      <main className="flex-1">
        <div className="bg-[#0B0B0D] px-4 py-8 text-white sm:px-6">
          <div className="mx-auto max-w-7xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FE181A]">
              Partner Operations
            </span>
            <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Establishment & Admin Dashboard
            </h1>
            <p className="mt-1 text-sm text-zinc-400 sm:text-base">
              Manage incoming reservations, check in arriving vehicles, and update lot rates or slot capacity across the Philippines.
            </p>
          </div>
        </div>

        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
          <AdminDashboardClient
            metrics={metrics}
            initialBookings={serializedBookings}
            initialLots={lotsWithOccupancy}
          />
        </div>
      </main>
      <Footer />
    </div>
  );
}
