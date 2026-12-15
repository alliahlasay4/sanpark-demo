"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Plus, Search } from "lucide-react";
import { formatPeso, formatTimeRange } from "@/lib/format";

interface AdminBooking {
  id: string;
  referenceCode: string;
  plateNumber: string;
  vehicleType: string;
  startTime: string;
  endTime: string;
  totalAmount: number;
  status: string;
  user: { name: string; email: string };
  establishment: { id: string; name: string; area: string };
  payment: { status: string; method: string | null } | null;
}

interface AdminLot {
  id: string;
  name: string;
  area: string;
  hourlyRate: number;
  motorcycleRate: number;
  totalSlots: number;
  occupiedNow: number;
  availableNow: number;
  isActive: boolean;
  isCovered: boolean;
}

interface AdminDashboardProps {
  metrics: {
    confirmedCount: number;
    checkedInCount: number;
    totalRevenue: number;
    totalCapacity: number;
    totalOccupied: number;
  };
  initialBookings: AdminBooking[];
  initialLots: AdminLot[];
}

export function AdminDashboardClient({
  metrics,
  initialBookings,
  initialLots,
}: AdminDashboardProps) {
  const router = useRouter();
  const [bookings, setBookings] = useState<AdminBooking[]>(initialBookings);
  const [lots, setLots] = useState<AdminLot[]>(initialLots);
  const [searchTerm, setSearchTerm] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showAddLot, setShowAddLot] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [newLot, setNewLot] = useState({
    name: "",
    area: "Greenhills",
    address: "",
    lat: "14.6035",
    lng: "121.0390",
    hourlyRate: "50",
    motorcycleRate: "25",
    totalSlots: "25",
    description: "Partner parking facility in San Juan City.",
    instructions: "Show your SanPark QR code to the gate attendant.",
  });

  const filteredBookings = bookings.filter((b) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      b.referenceCode.toLowerCase().includes(q) ||
      b.plateNumber.toLowerCase().includes(q) ||
      b.user.name.toLowerCase().includes(q) ||
      b.establishment.name.toLowerCase().includes(q)
    );
  });

  async function refreshOverview() {
    const res = await fetch("/api/admin/overview");
    if (!res.ok) return;
    const data = await res.json();
    setBookings(data.bookings ?? []);
    setLots(data.establishments ?? []);
    router.refresh();
  }

  async function handleCheckIn(bookingId: string) {
    setBusyId(bookingId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/bookings/${bookingId}/checkin`, {
        method: "POST",
      });
      if (res.ok) {
        setFeedback("Driver checked in.");
        await refreshOverview();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleCancelBooking(bookingId: string) {
    setBusyId(bookingId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/cancel`, {
        method: "POST",
      });
      if (res.ok) {
        setFeedback("Reservation cancelled and slot released.");
        await refreshOverview();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleUpdateLot(
    lotId: string,
    patch: { totalSlots?: number; hourlyRate?: number; isActive?: boolean },
  ) {
    setBusyId(lotId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/establishments/${lotId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        setFeedback("Establishment settings saved.");
        await refreshOverview();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateLot(e: React.FormEvent) {
    e.preventDefault();
    setBusyId("create-lot");
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/establishments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newLot),
      });
      if (res.ok) {
        setShowAddLot(false);
        setNewLot({
          name: "",
          area: "Greenhills",
          address: "",
          lat: "14.6035",
          lng: "121.0390",
          hourlyRate: "50",
          motorcycleRate: "25",
          totalSlots: "25",
          description: "Partner parking facility in San Juan City.",
          instructions: "Show your SanPark QR code to the gate attendant.",
        });
        setFeedback("New parking establishment added.");
        await refreshOverview();
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-8">
      {/* Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-600">Confirmed Bookings</p>
          <p className="mt-1 text-3xl font-bold text-slate-900">
            {metrics.confirmedCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-600">Checked In</p>
          <p className="mt-1 text-3xl font-bold text-teal-700">
            {metrics.checkedInCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-600">Test Revenue</p>
          <p className="mt-1 text-3xl font-bold text-slate-900">
            {formatPeso(metrics.totalRevenue)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-600">Current Occupancy</p>
          <p className="mt-1 text-3xl font-bold text-slate-900">
            {metrics.totalOccupied} / {metrics.totalCapacity}
          </p>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-semibold text-teal-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Reservations & Gate Check-In */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Reservations & Gate Check-In
            </h2>
            <p className="text-sm text-slate-600">
              Verify driver booking codes (`SP-XXXX`) or plate numbers at the entrance.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search code, plate, or driver..."
              className="min-h-[42px] w-full rounded-xl border border-slate-300 pl-9 pr-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
              <tr>
                <th className="py-3 pr-4">Code</th>
                <th className="py-3 pr-4">Driver & Plate</th>
                <th className="py-3 pr-4">Establishment</th>
                <th className="py-3 pr-4">Schedule</th>
                <th className="py-3 pr-4">Amount</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredBookings.map((b) => (
                <tr key={b.id} className="align-middle">
                  <td className="py-3.5 pr-4 font-mono font-bold text-slate-900">
                    {b.referenceCode}
                  </td>
                  <td className="py-3.5 pr-4">
                    <div className="font-semibold text-slate-900">
                      {b.user.name}
                    </div>
                    <div className="text-xs text-slate-500">
                      {b.vehicleType} · {b.plateNumber}
                    </div>
                  </td>
                  <td className="py-3.5 pr-4 text-slate-700">
                    {b.establishment.name}
                  </td>
                  <td className="py-3.5 pr-4 text-slate-600">
                    {formatTimeRange(b.startTime, b.endTime)}
                  </td>
                  <td className="py-3.5 pr-4 font-semibold text-slate-900">
                    {formatPeso(b.totalAmount)}
                  </td>
                  <td className="py-3.5 pr-4">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800">
                      {b.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="py-3.5 text-right space-x-2 whitespace-nowrap">
                    {b.status === "CONFIRMED" && (
                      <button
                        type="button"
                        disabled={busyId === b.id}
                        onClick={() => handleCheckIn(b.id)}
                        className="min-h-[36px] cursor-pointer rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                      >
                        Check In
                      </button>
                    )}
                    {(b.status === "CONFIRMED" || b.status === "PENDING") && (
                      <button
                        type="button"
                        disabled={busyId === b.id}
                        onClick={() => handleCancelBooking(b.id)}
                        className="min-h-[36px] cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Manage Lots */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Partner Parking Lots
            </h2>
            <p className="text-sm text-slate-600">
              Adjust hourly rates, total slot capacity, or add a new establishment.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddLot((prev) => !prev)}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            <span>{showAddLot ? "Close Form" : "Add Parking Lot"}</span>
          </button>
        </div>

        {showAddLot && (
          <form
            onSubmit={handleCreateLot}
            className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3"
          >
            <input
              required
              placeholder="Establishment name"
              value={newLot.name}
              onChange={(e) => setNewLot({ ...newLot, name: e.target.value })}
              className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
            />
            <input
              required
              placeholder="Area (e.g. Greenhills)"
              value={newLot.area}
              onChange={(e) => setNewLot({ ...newLot, area: e.target.value })}
              className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
            />
            <input
              required
              placeholder="Street address"
              value={newLot.address}
              onChange={(e) => setNewLot({ ...newLot, address: e.target.value })}
              className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
            />
            <input
              required
              type="number"
              placeholder="Car rate (PHP/hr)"
              value={newLot.hourlyRate}
              onChange={(e) =>
                setNewLot({ ...newLot, hourlyRate: e.target.value })
              }
              className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
            />
            <input
              required
              type="number"
              placeholder="Total slots"
              value={newLot.totalSlots}
              onChange={(e) =>
                setNewLot({ ...newLot, totalSlots: e.target.value })
              }
              className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
            />
            <button
              type="submit"
              disabled={busyId === "create-lot"}
              className="min-h-[42px] cursor-pointer rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Save New Lot
            </button>
          </form>
        )}

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {lots.map((lot) => (
            <div
              key={lot.id}
              className="rounded-xl border border-slate-200 p-4 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase text-teal-700">
                    {lot.area}
                  </p>
                  <h3 className="text-base font-bold text-slate-900">
                    {lot.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Open right now: {lot.availableNow} / {lot.totalSlots} slots
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateLot(lot.id, { isActive: !lot.isActive })
                  }
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold ${
                    lot.isActive
                      ? "bg-teal-50 text-teal-800"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {lot.isActive ? "Active" : "Paused"}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="font-medium text-slate-700">
                  Rate: {formatPeso(lot.hourlyRate)}/hr
                </span>
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateLot(lot.id, {
                      hourlyRate: lot.hourlyRate + 5,
                    })
                  }
                  className="cursor-pointer rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:bg-slate-50"
                >
                  +₱5
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateLot(lot.id, {
                      hourlyRate: Math.max(15, lot.hourlyRate - 5),
                    })
                  }
                  className="cursor-pointer rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:bg-slate-50"
                >
                  -₱5
                </button>
                <span className="ml-auto font-medium text-slate-700">
                  Slots: {lot.totalSlots}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateLot(lot.id, {
                      totalSlots: lot.totalSlots + 5,
                    })
                  }
                  className="cursor-pointer rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:bg-slate-50"
                >
                  +5 slots
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
