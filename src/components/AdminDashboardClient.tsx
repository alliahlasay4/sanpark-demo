"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Plus, Search } from "lucide-react";
import { calculateOpenTimeBilling, formatPeso, formatTimeRange } from "@/lib/format";

interface AdminBooking {
  id: string;
  referenceCode: string;
  plateNumber: string;
  vehicleType: string;
  startTime: string;
  endTime: string | null;
  hours?: number;
  isOpenTime?: boolean;
  hourlyRateApplied?: number;
  depositAmount?: number;
  totalAmount: number;
  checkedOutAt?: string | null;
  exitPaymentMethod?: string | null;
  status: string;
  user: {
    id: string;
    name: string;
    email: string;
    vehicleDetails: string | null;
    licenseNumber: string | null;
    orcrDocumentName: string | null;
    driversLicenseName: string | null;
    vehicles?: {
      id: string;
      plateNumber: string;
      orcrDocumentName: string | null;
      isDefault: boolean;
    }[];
  };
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
  const [exitMethods, setExitMethods] = useState<Record<string, string>>({});
  const [showAddLot, setShowAddLot] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [newLot, setNewLot] = useState({
    name: "",
    area: "Metro Manila",
    address: "",
    lat: "14.6035",
    lng: "121.0390",
    hourlyRate: "50",
    motorcycleRate: "25",
    totalSlots: "25",
    description: "Partner parking facility in the Philippines.",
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

  async function handleCheckOut(bookingId: string) {
    setBusyId(bookingId);
    setFeedback(null);
    try {
      const paymentMethod = exitMethods[bookingId] ?? "CASH";
      const res = await fetch(`/api/admin/bookings/${bookingId}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentMethod }),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback(
          data.balanceDue > 0
            ? `Checked out. Exit balance ${formatPeso(data.balanceDue)} settled via ${paymentMethod}.`
            : "Driver checked out and slot released.",
        );
        await refreshOverview();
      } else {
        setFeedback(data.error || "Could not check out booking.");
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
          area: "Metro Manila",
          address: "",
          lat: "14.6035",
          lng: "121.0390",
          hourlyRate: "50",
          motorcycleRate: "25",
          totalSlots: "25",
          description: "Partner parking facility in the Philippines.",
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
        <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
            Confirmed Bookings
          </p>
          <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums text-[#0B0B0D]">
            {metrics.confirmedCount}
          </p>
        </div>
        <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
            Checked In
          </p>
          <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums text-emerald-700">
            {metrics.checkedInCount}
          </p>
        </div>
        <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
            Total Revenue
          </p>
          <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums text-[#0B0B0D]">
            {formatPeso(metrics.totalRevenue)}
          </p>
        </div>
        <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
            Current Occupancy
          </p>
          <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums text-[#FE181A]">
            {metrics.totalOccupied} / {metrics.totalCapacity}
          </p>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Reservations & Gate Check-In */}
      <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-[#0B0B0D]">
              Reservations & Gate Check-In
            </h2>
            <p className="text-sm text-zinc-600">
              Verify driver booking codes (<code className="font-mono">SP-XXXX</code>) or plate numbers at the entrance.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-zinc-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search code, plate, or driver..."
              className="min-h-[44px] w-full rounded-2xl border border-zinc-300 bg-[#F5F5F7] pl-10 pr-3.5 text-sm text-[#0B0B0D] focus:border-[#FE181A] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 text-xs font-bold uppercase tracking-wider text-zinc-500">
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
            <tbody className="divide-y divide-zinc-100">
              {filteredBookings.map((b) => (
                <tr key={b.id} className="align-middle">
                  <td className="py-3.5 pr-4 font-mono font-bold text-[#0B0B0D]">
                    {b.referenceCode}
                  </td>
                  <td className="py-3.5 pr-4">
                    <div className="font-bold text-[#0B0B0D]">
                      {b.user.name}
                    </div>
                    <div className="font-mono text-xs text-zinc-500">
                      {b.vehicleType} · {b.plateNumber}
                      {b.user.vehicleDetails ? ` · ${b.user.vehicleDetails}` : ""}
                    </div>
                    {(() => {
                      const matchedVehicle = b.user.vehicles?.find(
                        (v) => v.plateNumber === b.plateNumber,
                      );
                      const hasOrcr = Boolean(
                        matchedVehicle?.orcrDocumentName || b.user.orcrDocumentName,
                      );
                      const orcrHref = matchedVehicle
                        ? `/api/users/${b.user.id}/documents/orcr?vehicleId=${matchedVehicle.id}`
                        : `/api/users/${b.user.id}/documents/orcr`;

                      if (
                        !b.user.licenseNumber &&
                        !hasOrcr &&
                        !b.user.driversLicenseName
                      ) {
                        return null;
                      }

                      return (
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                          {b.user.licenseNumber && (
                            <span className="font-mono font-semibold text-zinc-600">
                              Lic: {b.user.licenseNumber}
                            </span>
                          )}
                          {hasOrcr && (
                            <a
                              href={orcrHref}
                              target="_blank"
                              rel="noreferrer"
                              className="font-bold text-[#D91012] hover:underline"
                            >
                              OR/CR
                            </a>
                          )}
                          {b.user.driversLicenseName && (
                            <a
                              href={`/api/users/${b.user.id}/documents/license`}
                              target="_blank"
                              rel="noreferrer"
                              className="font-bold text-[#D91012] hover:underline"
                            >
                              License
                            </a>
                          )}
                        </div>
                      );
                    })()}
                  </td>
                  <td className="py-3.5 pr-4 font-medium text-zinc-700">
                    {b.establishment.name}
                  </td>
                  <td className="py-3.5 pr-4 text-zinc-600">
                    {formatTimeRange(b.startTime, b.endTime)}
                  </td>
                  <td className="py-3.5 pr-4 font-mono font-bold tabular-nums text-[#0B0B0D]">
                    {formatPeso(b.totalAmount)}
                    {b.isOpenTime && b.status === "CHECKED_IN" && b.hourlyRateApplied ? (
                      <div className="text-[10px] font-sans font-semibold text-amber-700">
                        Est. due:{" "}
                        {formatPeso(
                          calculateOpenTimeBilling(
                            b.startTime,
                            new Date(),
                            b.hourlyRateApplied,
                            b.depositAmount ?? b.hourlyRateApplied,
                          ).balanceDue,
                        )}
                      </div>
                    ) : null}
                  </td>
                  <td className="py-3.5 pr-4">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                        b.status === "CONFIRMED" || b.status === "CHECKED_IN"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : b.status === "PENDING"
                            ? "border-amber-200 bg-amber-50 text-amber-800"
                            : "border-zinc-200 bg-zinc-100 text-zinc-600"
                      }`}
                    >
                      {b.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="py-3.5 text-right space-x-2 whitespace-nowrap">
                    {b.status === "CONFIRMED" && (
                      <button
                        type="button"
                        disabled={busyId === b.id}
                        onClick={() => handleCheckIn(b.id)}
                        className="min-h-[36px] cursor-pointer rounded-full bg-[#FE181A] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#D91012] disabled:opacity-50"
                      >
                        Check In
                      </button>
                    )}
                    {b.status === "CHECKED_IN" && (
                      <div className="inline-flex items-center gap-1.5">
                        {b.isOpenTime && (
                          <select
                            aria-label="Exit settlement method"
                            value={exitMethods[b.id] ?? "CASH"}
                            onChange={(e) =>
                              setExitMethods((prev) => ({
                                ...prev,
                                [b.id]: e.target.value,
                              }))
                            }
                            className="min-h-[36px] rounded-full border border-zinc-300 bg-white px-2.5 text-xs font-semibold text-[#0B0B0D]"
                          >
                            <option value="CASH">Cash</option>
                            <option value="WALLET">Wallet</option>
                            <option value="GCASH">GCash</option>
                            <option value="QRPH">QRPh</option>
                            <option value="CARD">Card</option>
                          </select>
                        )}
                        <button
                          type="button"
                          disabled={busyId === b.id}
                          onClick={() => handleCheckOut(b.id)}
                          className="min-h-[36px] cursor-pointer rounded-full bg-[#0B0B0D] px-4 py-1.5 text-xs font-bold text-white hover:bg-zinc-800 disabled:opacity-50"
                        >
                          Check Out
                        </button>
                      </div>
                    )}
                    {(b.status === "CONFIRMED" || b.status === "PENDING") && (
                      <button
                        type="button"
                        disabled={busyId === b.id}
                        onClick={() => handleCancelBooking(b.id)}
                        className="min-h-[36px] cursor-pointer rounded-full border border-zinc-300 bg-white px-4 py-1.5 text-xs font-bold text-[#0B0B0D] hover:bg-zinc-50 disabled:opacity-50"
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
      <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#0B0B0D]">
              Partner Parking Lots
            </h2>
            <p className="text-sm text-zinc-600">
              Adjust hourly rates, total slot capacity, or add a new establishment.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddLot((prev) => !prev)}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full bg-[#0B0B0D] px-5 text-sm font-bold text-white hover:bg-zinc-800"
          >
            <Plus className="h-4 w-4 text-[#FE181A]" />
            <span>{showAddLot ? "Close Form" : "Add Parking Lot"}</span>
          </button>
        </div>

        {showAddLot && (
          <form
            onSubmit={handleCreateLot}
            className="mt-5 grid grid-cols-1 gap-3 rounded-2xl border border-zinc-200 bg-[#F5F5F7] p-4 sm:grid-cols-3"
          >
            <input
              required
              placeholder="Establishment name"
              value={newLot.name}
              onChange={(e) => setNewLot({ ...newLot, name: e.target.value })}
              className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[#FE181A] focus:outline-none"
            />
            <input
              required
              placeholder="Area / City (e.g. Makati, BGC, Cebu)"
              value={newLot.area}
              onChange={(e) => setNewLot({ ...newLot, area: e.target.value })}
              className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[#FE181A] focus:outline-none"
            />
            <input
              required
              placeholder="Street address"
              value={newLot.address}
              onChange={(e) =>
                setNewLot({ ...newLot, address: e.target.value })
              }
              className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[#FE181A] focus:outline-none"
            />
            <input
              required
              type="number"
              placeholder="Car rate (PHP/hr)"
              value={newLot.hourlyRate}
              onChange={(e) =>
                setNewLot({ ...newLot, hourlyRate: e.target.value })
              }
              className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[#FE181A] focus:outline-none"
            />
            <input
              required
              type="number"
              placeholder="Total slots"
              value={newLot.totalSlots}
              onChange={(e) =>
                setNewLot({ ...newLot, totalSlots: e.target.value })
              }
              className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[#FE181A] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busyId === "create-lot"}
              className="min-h-[44px] cursor-pointer rounded-full bg-[#FE181A] px-5 text-sm font-bold text-white hover:bg-[#D91012]"
            >
              Save New Lot
            </button>
          </form>
        )}

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {lots.map((lot) => (
            <div
              key={lot.id}
              className="flex flex-col gap-3 rounded-2xl border border-zinc-200 p-4 transition hover:border-zinc-300"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#D91012]">
                    {lot.area}
                  </p>
                  <h3 className="font-display text-base font-bold text-[#0B0B0D]">
                    {lot.name}
                  </h3>
                  <p className="font-mono text-xs text-zinc-500">
                    Open now: {lot.availableNow} / {lot.totalSlots} slots
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateLot(lot.id, { isActive: !lot.isActive })
                  }
                  className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-bold ${
                    lot.isActive
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-zinc-200 bg-zinc-100 text-zinc-600"
                  }`}
                >
                  {lot.isActive ? "Active" : "Paused"}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3 text-sm">
                <span className="font-mono font-bold text-[#0B0B0D]">
                  {formatPeso(lot.hourlyRate)}/hr
                </span>
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateLot(lot.id, {
                      hourlyRate: lot.hourlyRate + 5,
                    })
                  }
                  className="cursor-pointer rounded-full border border-zinc-300 px-3 py-1 text-xs font-bold hover:border-[#FE181A] hover:text-[#D91012]"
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
                  className="cursor-pointer rounded-full border border-zinc-300 px-3 py-1 text-xs font-bold hover:border-[#FE181A] hover:text-[#D91012]"
                >
                  -₱5
                </button>
                <span className="ml-auto font-mono text-xs font-bold text-zinc-600">
                  Slots: {lot.totalSlots}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateLot(lot.id, {
                      totalSlots: lot.totalSlots + 5,
                    })
                  }
                  className="cursor-pointer rounded-full bg-[#0B0B0D] px-3 py-1 text-xs font-bold text-white hover:bg-zinc-800"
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
