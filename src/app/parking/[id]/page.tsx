import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Clock,
  Info,
  MapPin,
  Navigation,
  ShieldCheck,
  Umbrella,
  Users,
} from "lucide-react";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { isEstablishmentPubliclyBookable } from "@/lib/platform";
import {
  getAvailableSlots,
  scheduleExpireStaleHolds,
} from "@/lib/availability";
import {
  buildWindowFromInputs,
  getCurrentManilaDateAndTime,
  getDefaultBookingWindow,
  getGoogleMapsDirectionsUrl,
} from "@/lib/format";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { BookingWidget } from "@/components/BookingWidget";
import { LotPhotoGallery } from "@/components/LotPhotoGallery";
import { SingleLotMap } from "@/components/SingleLotMap";

export const dynamic = "force-dynamic";

export default async function ParkingDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  scheduleExpireStaleHolds();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const defaults = getDefaultBookingWindow();
  const nowManila = getCurrentManilaDateAndTime();

  const dateStr = typeof sp.date === "string" ? sp.date : nowManila.dateStr;
  const timeStr = typeof sp.time === "string" ? sp.time : nowManila.timeStr;
  const hoursVal =
    typeof sp.hours === "string"
      ? Number(sp.hours) || defaults.hours
      : defaults.hours;
  const vehicleType = sp.vehicleType === "MOTORCYCLE" ? "MOTORCYCLE" : "CAR";

  const [lot, user] = await Promise.all([
    prisma.establishment.findFirst({
      where: { OR: [{ id }, { slug: id }] },
      include: {
        host: {
          select: { id: true, name: true, accountStatus: true },
        },
        images: {
          select: { id: true, sortOrder: true },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        },
      },
    }),
    getSessionUser(),
  ]);

  if (!lot || lot.deletedAt) {
    notFound();
  }

  const isBookable = isEstablishmentPubliclyBookable(lot);
  const canPreviewUnpublished =
    user?.role === Role.ADMIN ||
    (user?.role === Role.HOST && lot.hostId === user.id);

  if (!isBookable && !canPreviewUnpublished) {
    notFound();
  }

  const { startTime, endTime, hours } = buildWindowFromInputs(
    dateStr,
    timeStr,
    hoursVal,
  );
  const availableSlots = await getAvailableSlots(lot, startTime, endTime);

  const galleryUrls =
    lot.images.length > 0
      ? lot.images.map((img) => `/api/establishments/${lot.id}/images/${img.id}`)
      : [lot.imageUrl];

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F7] text-[#0B0B0D]">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
        <Link
          href={
            user?.role === Role.HOST
              ? "/host"
              : user?.role === Role.ADMIN
                ? "/admin"
                : "/explore"
          }
          className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-[#0B0B0D] shadow-sm ring-1 ring-zinc-200 transition hover:ring-[#FE181A]"
        >
          <ArrowLeft className="h-4 w-4 text-[#FE181A]" />
          <span>
            {user?.role === Role.HOST
              ? "Back to Host Dashboard"
              : user?.role === Role.ADMIN
                ? "Back to Admin Dashboard"
                : "Back to all parking lots"}
          </span>
        </Link>

        {!isBookable && (
          <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
            Preview mode: This listing is currently{" "}
            <span className="font-bold">{lot.approvalStatus}</span>
            {!lot.isActive ? " and paused by host" : ""}. It is hidden from drivers and cannot accept new bookings.
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-7 lg:grid-cols-12">
          {/* Left Column: Facility Details */}
          <div className="lg:col-span-7 space-y-6">
            <div className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-sm">
              <LotPhotoGallery
                name={lot.name}
                area={lot.area}
                images={galleryUrls}
              />

              <div className="p-6 sm:p-7">
                <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B0B0D] sm:text-3xl">
                  {lot.name}
                </h1>
                <p className="mt-2 flex items-start gap-2 text-base text-zinc-600">
                  <MapPin className="mt-1 h-5 w-5 shrink-0 text-[#FE181A]" />
                  <span>{lot.address}</span>
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F7] px-3.5 py-1.5 text-xs font-bold text-[#0B0B0D]">
                    <Clock className="h-3.5 w-3.5 text-[#FE181A]" />
                    Open {lot.openTime} – {lot.closeTime}
                  </span>
                  {lot.isCovered && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F7] px-3.5 py-1.5 text-xs font-bold text-[#0B0B0D]">
                      <Umbrella className="h-3.5 w-3.5 text-[#FE181A]" />
                      Covered Bays
                    </span>
                  )}
                  {lot.hasCctv && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F7] px-3.5 py-1.5 text-xs font-bold text-[#0B0B0D]">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#FE181A]" />
                      24/7 CCTV
                    </span>
                  )}
                  {lot.hasPwdAccess && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F7] px-3.5 py-1.5 text-xs font-bold text-[#0B0B0D]">
                      <Users className="h-3.5 w-3.5 text-[#FE181A]" />
                      PWD Accessible
                    </span>
                  )}
                </div>

                <div className="mt-6 border-t border-zinc-100 pt-5">
                  <h2 className="font-display text-lg font-bold text-[#0B0B0D]">
                    About this parking facility
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-600 sm:text-base">
                    {lot.description}
                  </p>
                </div>

                {lot.instructions.trim().length > 0 && (
                  <div className="mt-5 rounded-2xl bg-[#0B0B0D] p-4 text-white">
                    <div className="flex items-start gap-3">
                      <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#FE181A]" />
                      <div>
                        <h3 className="font-display text-sm font-bold text-white">
                          Entry &amp; Gate Instructions
                        </h3>
                        <p className="mt-1 text-sm text-zinc-300">
                          {lot.instructions}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-[#0B0B0D]">
                  Location Map
                </h2>
                <a
                  href={getGoogleMapsDirectionsUrl(
                    lot.lat,
                    lot.lng,
                    lot.driveUrl,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#FE181A] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#D91012]"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  <span>Get Directions</span>
                </a>
              </div>
              <SingleLotMap name={lot.name} lat={lot.lat} lng={lot.lng} />
            </div>
          </div>

          {/* Right Column: Ref #3 Booking Widget */}
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-20">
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
                openTime={lot.openTime}
                closeTime={lot.closeTime}
                isBookable={isBookable}
                userRole={user?.role ?? null}
                kycStatus={user?.kycStatus ?? null}
                kycRejectionReason={user?.kycRejectionReason ?? null}
                user={
                  user
                    ? {
                        id: user.id,
                        name: user.name,
                        defaultPlateNumber: user.defaultPlateNumber,
                        vehicles: user.vehicles,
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
