import { prisma } from "@/lib/prisma";
import { expireStaleHolds, getAvailableSlots } from "@/lib/availability";
import { buildWindowFromInputs, getDefaultBookingWindow } from "@/lib/format";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ExploreClient } from "@/components/ExploreClient";

export const dynamic = "force-dynamic";

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await expireStaleHolds();
  const sp = await searchParams;
  const defaults = getDefaultBookingWindow();

  const area = typeof sp.area === "string" ? sp.area : "All";
  const dateStr = typeof sp.date === "string" ? sp.date : defaults.dateStr;
  const timeStr = typeof sp.time === "string" ? sp.time : defaults.startHourStr;
  const hoursVal =
    typeof sp.hours === "string" ? Number(sp.hours) || defaults.hours : defaults.hours;

  const { startTime, endTime, hours } = buildWindowFromInputs(
    dateStr,
    timeStr,
    hoursVal,
  );

  const allActiveLots = await prisma.establishment.findMany({
    where: { isActive: true },
    orderBy: { hourlyRate: "asc" },
  });

  const areas = Array.from(new Set(allActiveLots.map((l) => l.area)));

  const filteredLots =
    area && area !== "All"
      ? allActiveLots.filter((l) => l.area === area)
      : allActiveLots;

  const enriched = await Promise.all(
    filteredLots.map(async (lot) => {
      const availableSlots = await getAvailableSlots(lot, startTime, endTime);
      return { ...lot, availableSlots };
    }),
  );

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar />
      <ExploreClient
        initialLots={enriched}
        initialArea={area}
        initialDate={dateStr}
        initialTime={timeStr}
        initialHours={hours}
        areas={areas}
      />
      <Footer />
    </div>
  );
}
