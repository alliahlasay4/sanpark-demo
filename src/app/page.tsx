import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  MapPin,
  QrCode,
  ShieldCheck,
  Umbrella,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { expireStaleHolds, getAvailableSlots } from "@/lib/availability";
import { formatPeso, getDefaultBookingWindow } from "@/lib/format";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { HomeSearchForm } from "@/components/HomeSearchForm";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await expireStaleHolds();
  const defaultWindow = getDefaultBookingWindow();

  const lots = await prisma.establishment.findMany({
    where: { isActive: true },
    orderBy: { hourlyRate: "asc" },
  });

  const enrichedLots = await Promise.all(
    lots.map(async (lot) => {
      const availableSlots = await getAvailableSlots(
        lot,
        defaultWindow.startTime,
        defaultWindow.endTime,
      );
      return { ...lot, availableSlots };
    }),
  );

  const areas = Array.from(new Set(lots.map((l) => l.area)));

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <Navbar />

      <main className="flex-1">
        {/* Hero & Search */}
        <section className="border-b border-slate-200 bg-slate-50/70">
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-14">
            <div className="max-w-3xl">
              <p className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-sm font-semibold text-teal-800">
                <MapPin className="h-4 w-4" />
                San Juan City Partner Lots
              </p>
              <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
                Book your parking slot before you drive.
              </h1>
              <p className="mt-3 text-lg text-slate-600">
                Compare hourly rates across San Juan establishments, reserve a guaranteed slot in three steps, and pay online for an instant QR gate pass.
              </p>
            </div>

            <div className="mt-7">
              <HomeSearchForm
                defaultDate={defaultWindow.dateStr}
                defaultTime={defaultWindow.startHourStr}
                defaultHours={defaultWindow.hours}
                areas={areas}
              />
            </div>

            {/* Quick Area Shortcuts */}
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-slate-600 mr-1">
                Quick areas:
              </span>
              {areas.map((area) => (
                <Link
                  key={area}
                  href={`/explore?area=${encodeURIComponent(area)}`}
                  className="inline-flex min-h-[38px] items-center rounded-full border border-slate-300 bg-white px-4 py-1.5 text-sm font-medium text-slate-800 hover:border-teal-700 hover:text-teal-800"
                >
                  {area}
                </Link>
              ))}
              <Link
                href="/explore"
                className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-slate-900 px-4 py-1.5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <span>Open Interactive Map</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* Featured Parking Lots */}
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                Available parking right now
              </h2>
              <p className="mt-1 text-base text-slate-600">
                Live slot availability for sample partner establishments in San Juan City.
              </p>
            </div>
            <Link
              href="/explore"
              className="inline-flex min-h-[44px] items-center gap-1.5 text-base font-semibold text-teal-700 hover:text-teal-800"
            >
              <span>View all on map</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {enrichedLots.map((lot) => (
              <Link
                key={lot.id}
                href={`/parking/${lot.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:border-teal-700/60 hover:shadow-md"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 border-b border-slate-100">
                  <img
                    src={lot.imageUrl}
                    alt={lot.name}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  <span
                    className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-bold shadow-sm ${
                      lot.availableSlots > 0
                        ? "bg-white text-teal-800"
                        : "bg-rose-600 text-white"
                    }`}
                  >
                    {lot.availableSlots > 0
                      ? `${lot.availableSlots} of ${lot.totalSlots} slots open`
                      : "Full for next hour"}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
                        {lot.area}
                      </p>
                      <h3 className="mt-0.5 text-lg font-bold text-slate-900 group-hover:text-teal-800">
                        {lot.name}
                      </h3>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-xl font-bold text-slate-900">
                        {formatPeso(lot.hourlyRate)}
                      </span>
                      <span className="text-sm text-slate-500">/hr</span>
                    </div>
                  </div>

                  <p className="mt-2 text-sm text-slate-600 line-clamp-2">
                    {lot.address}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2 text-xs font-medium text-slate-700">
                    {lot.isCovered && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1">
                        <Umbrella className="h-3.5 w-3.5 text-teal-700" />
                        Covered
                      </span>
                    )}
                    {lot.hasCctv && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1">
                        <ShieldCheck className="h-3.5 w-3.5 text-teal-700" />
                        CCTV
                      </span>
                    )}
                    {lot.hasPwdAccess && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1">
                        PWD Access
                      </span>
                    )}
                  </div>

                  <div className="mt-auto pt-4 flex items-center justify-between border-t border-slate-100 text-sm font-semibold text-teal-700">
                    <span>Open {lot.openTime} – {lot.closeTime}</span>
                    <span>Book slot →</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* 3-Step Guide */}
        <section className="border-t border-slate-200 bg-slate-50">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              How SanPark works
            </h2>
            <p className="mt-1 text-base text-slate-600">
              Clear steps designed so any driver can reserve in under a minute.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700 font-bold text-lg">
                  1
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900">
                  Pick a parking area
                </h3>
                <p className="mt-2 text-base text-slate-600">
                  Browse the map or list to check exact hourly rates, open slots, and covered options near your destination.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700 font-bold text-lg">
                  2
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900">
                  Choose time & plate number
                </h3>
                <p className="mt-2 text-base text-slate-600">
                  Select your arrival time and duration. See your exact total upfront with zero hidden fees.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <QrCode className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900">
                  Pay & show your pass
                </h3>
                <p className="mt-2 text-base text-slate-600">
                  Complete payment using GCash, Maya, QR Ph, or Card and show your digital QR code at the lot entrance.
                </p>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-teal-700" />
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Testing with a partner or evaluating the admin side?
                  </h3>
                  <p className="text-base text-slate-600">
                    Use the one-click Demo Driver or Demo Admin login on the sign-in page to test bookings, payments, and lot check-in.
                  </p>
                </div>
              </div>
              <Link
                href="/login"
                className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-slate-900 px-5 py-2.5 text-base font-semibold text-white hover:bg-slate-800"
              >
                Open Demo Login
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
