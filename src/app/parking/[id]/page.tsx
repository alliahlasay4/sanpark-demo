import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Clock,
  Info,
  MapPin,
  ShieldCheck,
  Umbrella,
  Users,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { expireStaleHolds, getAvailableSlots } from "@/lib/availability";
import { buildWindowFromInputs, getDefaultBookingWindow } from "@/lib/format";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { BookingWidget } from "@/components/BookingWidget";
import { SingleLotMap } from "@/components/SingleLotMap";

export const dynamic = "force-dynamic";

export default async function ParkingDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await expireStaleHolds();
  const { id } = await params;
  const sp = await searchParams;
  const defaults = getDefaultBookingWindow();

  const dateStr = typeof sp.date === "string" ? sp.date : defaults.dateStr;
  const timeStr = typeof sp.time === "string" ? sp.time : defaults.startHourStr;
  const hoursVal =
    typeof sp.hours === "string" ? Number(sp.hours) || defaults.hours : defaults.hours;
  const vehicleType =
    sp.vehicleType === "MOTORCYCLE" ? "MOTORCYCLE" : "CAR";

  const lot = await prisma.establishment.findFirst({
    where: { OR: [{ id }, { slug: id }] },
  });

  if (!lot) {
    notFound();
  }

  const { startTime, endTime, hours } = buildWindowFromInputs(
    dateStr,
    timeStr,
    hoursVal,
  );
  const [availableSlots, user] = await Promise.all([
    getAvailableSlots(lot, startTime, endTime),
    getSessionUser(),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        <Link
          href="/explore"
          className="inline-flex min-h-[40px] items-center gap-2 text-sm font-semibold text-slate-700 hover:text-teal-700"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to all parking lots</span>
        </Link>

        <div className="mt-4 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column: Details */}
          <div className="lg:col-span-7 space-y-6">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <img
                src={lot.imageUrl}
                alt={lot.name}
                className="h-64 w-full border-b border-slate-100 object-cover sm:h-72"
              />
              <div className="p-6">
                <p className="text-sm font-semibold uppercase tracking-wide text-teal-700">
                  {lot.area} · Sample Partner Lot
                </p>
                <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
                  {lot.name}
                </h1>
                <p className="mt-2 flex items-start gap-2 text-base text-slate-600">
                  <MapPin className="mt-1 h-5 w-5 shrink-0 text-teal-700" />
                  <span>{lot.address}</span>
                </p>

                <div className="mt-5 flex flex-wrap gap-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-800">
                    <Clock className="h-4 w-4 text-teal-700" />
                    Open {lot.openTime} – {lot.closeTime}
                  </span>
                  {lot.isCovered && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-800">
                      <Umbrella className="h-4 w-4 text-teal-700" />
                      Covered Bays
                    </span>
                  )}
                  {lot.hasCctv && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-800">
                      <ShieldCheck className="h-4 w-4 text-teal-700" />
                      24/7 CCTV
                    </span>
                  )}
                  {lot.hasPwdAccess && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-800">
                      <Users className="h-4 w-4 text-teal-700" />
                      PWD Accessible
                    </span>
                  )}
                </div>

                <div className="mt-6 border-t border-slate-100 pt-5">
                  <h2 className="text-lg font-bold text-slate-900">
                    About this parking facility
                  </h2>
                  <p className="mt-2 text-base text-slate-600">
                    {lot.description}
                  </p>
                </div>

                <div className="mt-5 rounded-xl border border-teal-200 bg-teal-50/70 p-4">
                  <div className="flex items-start gap-2.5">
                    <Info className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
                    <div>
                      <h3 className="text-sm font-bold text-teal-900">
                        Entry & Gate Instructions
                      </h3>
                      <p className="mt-1 text-sm text-teal-900/90">
                        {lot.instructions}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="mb-3 text-lg font-bold text-slate-900">
                Location Map
              </h2>
              <SingleLotMap name={lot.name} lat={lot.lat} lng={lot.lng} />
            </div>
          </div>

          {/* Right Column: Booking Form */}
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <BookingWidget
                establishmentId={lot.id}
                establishmentSlug={lot.slug}
                establishmentName={lot.name}
                hourlyRate={lot.hourlyRate}
                motorcycleRate={lot.motorcycleRate}
                supportsMotorcycle={lot.supportsMotorcycle}
                totalSlots={lot.totalSlots}
                initialAvailableSlots={availableSlots}
                initialDate={dateStr}
                initialTime={timeStr}
                initialHours={hours}
                initialVehicleType={vehicleType}
                user={
                  user
                    ? {
                        id: user.id,
                        name: user.name,
                        defaultPlateNumber: user.defaultPlateNumber,
                      }
                    : null
                }
              />
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
