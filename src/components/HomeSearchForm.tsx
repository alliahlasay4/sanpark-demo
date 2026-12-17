"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Clock, MapPin, Search } from "lucide-react";

interface HomeSearchFormProps {
  defaultDate: string;
  defaultTime: string;
  defaultHours: number;
  areas: string[];
}

export function HomeSearchForm({
  defaultDate,
  defaultTime,
  defaultHours,
  areas,
}: HomeSearchFormProps) {
  const router = useRouter();
  const [area, setArea] = useState("All");
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState(defaultTime);
  const [hours, setHours] = useState(String(defaultHours));

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (area && area !== "All") params.set("area", area);
    if (date) params.set("date", date);
    if (time) params.set("time", time);
    if (hours) params.set("hours", hours);
    router.push(`/explore?${params.toString()}`);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-lg sm:p-5"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="flex flex-col gap-1.5">
          <span className="flex items-center gap-1.5 text-sm font-semibold text-zinc-700">
            <MapPin className="h-4 w-4 text-[#FE181A]" />
            Area
          </span>
          <select
            value={area}
            onChange={(e) => setArea(e.target.value)}
            className="min-h-[46px] rounded-xl border border-zinc-300 bg-white px-3 text-base text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none focus:ring-2 focus:ring-[#FE181A]/20"
          >
            <option value="All">All Areas</option>
            {areas.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="flex items-center gap-1.5 text-sm font-semibold text-zinc-700">
            <Calendar className="h-4 w-4 text-[#FE181A]" />
            Date
          </span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="min-h-[46px] rounded-xl border border-zinc-300 bg-white px-3 text-base text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none focus:ring-2 focus:ring-[#FE181A]/20"
            required
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="flex items-center gap-1.5 text-sm font-semibold text-zinc-700">
            <Clock className="h-4 w-4 text-[#FE181A]" />
            Arrival Time
          </span>
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="min-h-[46px] rounded-xl border border-zinc-300 bg-white px-3 text-base text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none focus:ring-2 focus:ring-[#FE181A]/20"
            required
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-zinc-700">Duration</span>
          <select
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            className="min-h-[46px] rounded-xl border border-zinc-300 bg-white px-3 text-base text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none focus:ring-2 focus:ring-[#FE181A]/20"
          >
            {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((h) => (
              <option key={h} value={h}>
                {h} hour{h > 1 ? "s" : ""}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-end">
          <button
            type="submit"
            className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#FE181A] px-5 py-2.5 text-base font-bold text-white shadow-sm hover:bg-[#D91012] focus:outline-none focus:ring-2 focus:ring-[#FE181A] focus:ring-offset-2"
          >
            <Search className="h-5 w-5" />
            <span>Find Parking</span>
          </button>
        </div>
      </div>
    </form>
  );
}
