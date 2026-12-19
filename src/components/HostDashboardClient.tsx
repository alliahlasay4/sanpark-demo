"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Banknote,
  Building2,
  CheckCircle2,
  ExternalLink,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import {
  calculateOpenTimeBilling,
  formatPeso,
  formatTimeRange,
} from "@/lib/format";
import { QrGateScannerModal } from "./QrGateScannerModal";

export interface HostBookingItem {
  id: string;
  referenceCode: string;
  plateNumber: string;
  vehicleType: string;
  startTime: string;
  endTime: string | null;
  hours: number;
  isOpenTime: boolean;
  hourlyRateApplied: number;
  depositAmount: number;
  totalAmount: number;
  commissionRatePercent: number;
  platformFeeAmount: number;
  hostNetAmount: number;
  settledToHostAt: string | null;
  cancelledByRole: string | null;
  disputeNote: string | null;
  checkedInAt: string | null;
  checkedOutAt: string | null;
  exitPaymentMethod: string | null;
  status: string;
  user: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    vehicleDetails: string | null;
    kycStatus: "PENDING" | "VERIFIED" | "REJECTED";
  };
  establishment: {
    id: string;
    slug: string;
    name: string;
    area: string;
  };
  payment: {
    status: string;
    method: string | null;
    provider: string;
    amount: number;
    paidAt: string | null;
  } | null;
}

export interface HostLotItem {
  id: string;
  slug: string;
  name: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  hourlyRate: number;
  motorcycleRate: number;
  totalSlots: number;
  openTime: string;
  closeTime: string;
  isCovered: boolean;
  supportsMotorcycle: boolean;
  hasCctv: boolean;
  hasPwdAccess: boolean;
  isActive: boolean;
  approvalStatus: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
  adminNote: string | null;
  description: string;
  instructions: string;
  imageUrl: string;
  occupiedNow: number;
  availableNow: number;
}

export interface HostLedgerItem {
  id: string;
  type: "BOOKING_SETTLEMENT" | "PAYOUT_REQUEST" | "PAYOUT_REFUND";
  amount: number;
  balanceAfter: number;
  description: string;
  referenceCode: string | null;
  createdAt: string;
}

export interface HostPayoutItem {
  id: string;
  amount: number;
  method: "GCASH" | "MAYA" | "BANK";
  accountName: string;
  accountNumber: string;
  status: "PENDING" | "PAID" | "REJECTED";
  adminReference: string | null;
  adminNote: string | null;
  processedAt: string | null;
  createdAt: string;
}

interface HostMetrics {
  hostBalance: number;
  pendingEarnings: number;
  totalNetEarned: number;
  confirmedCount: number;
  checkedInCount: number;
  totalCapacity: number;
  totalOccupied: number;
  commissionRatePercent: number;
}

interface HostDashboardClientProps {
  initialMetrics: HostMetrics;
  initialBookings: HostBookingItem[];
  initialLots: HostLotItem[];
  initialLedger: HostLedgerItem[];
  initialPayouts: HostPayoutItem[];
}

function approvalBadgeClass(status: HostLotItem["approvalStatus"]) {
  switch (status) {
    case "APPROVED":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "PENDING":
      return "border-amber-200 bg-amber-50 text-amber-800";
    case "REJECTED":
    case "SUSPENDED":
      return "border-rose-200 bg-rose-50 text-rose-700";
  }
}

export function HostDashboardClient({
  initialMetrics,
  initialBookings,
  initialLots,
  initialLedger,
  initialPayouts,
}: HostDashboardClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"gate" | "lots" | "earnings">("gate");
  const [metrics, setMetrics] = useState<HostMetrics>(initialMetrics);
  const [bookings, setBookings] = useState<HostBookingItem[]>(initialBookings);
  const [lots, setLots] = useState<HostLotItem[]>(initialLots);
  const [ledger, setLedger] = useState<HostLedgerItem[]>(initialLedger);
  const [payouts, setPayouts] = useState<HostPayoutItem[]>(initialPayouts);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLotFilter, setSelectedLotFilter] = useState<string>("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Add lot form state
  const [showAddLot, setShowAddLot] = useState(false);
  const [newLot, setNewLot] = useState({
    name: "",
    area: "San Juan",
    address: "",
    lat: "14.6035",
    lng: "121.0390",
    hourlyRate: "50",
    motorcycleRate: "25",
    totalSlots: "15",
    openTime: "06:00",
    closeTime: "22:00",
    isCovered: true,
    supportsMotorcycle: true,
    hasCctv: true,
    hasPwdAccess: false,
    description: "",
    instructions: "Show your SanPark QR pass to the gate attendant on arrival.",
  });

  // Edit lot modal state
  const [editingLot, setEditingLot] = useState<HostLotItem | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    area: "",
    address: "",
    lat: "",
    lng: "",
    hourlyRate: "",
    motorcycleRate: "",
    totalSlots: "",
    openTime: "",
    closeTime: "",
    description: "",
    instructions: "",
    isCovered: true,
    supportsMotorcycle: true,
    hasCctv: true,
    hasPwdAccess: false,
  });

  // Payout form state
  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutMethod, setPayoutMethod] = useState<"GCASH" | "MAYA" | "BANK">("GCASH");
  const [payoutAccountName, setPayoutAccountName] = useState("");
  const [payoutAccountNumber, setPayoutAccountNumber] = useState("");

  async function refreshOverview() {
    const res = await fetch("/api/host/overview");
    if (!res.ok) return;
    const data = await res.json();
    if (data.metrics) setMetrics(data.metrics);
    if (data.bookings) setBookings(data.bookings);
    if (data.establishments) setLots(data.establishments);
    if (data.ledgerEntries) setLedger(data.ledgerEntries);
    if (data.payoutRequests) setPayouts(data.payoutRequests);
    setNowMs(Date.now());
    router.refresh();
  }

  function clearAlerts() {
    setFeedback(null);
    setErrorMsg(null);
  }

  const filteredBookings = bookings.filter((b) => {
    if (selectedLotFilter !== "ALL" && b.establishment.id !== selectedLotFilter) {
      return false;
    }
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      b.referenceCode.toLowerCase().includes(q) ||
      b.plateNumber.toLowerCase().includes(q) ||
      b.user.name.toLowerCase().includes(q) ||
      b.establishment.name.toLowerCase().includes(q)
    );
  });

  async function handleQuickCheckIn(booking: HostBookingItem) {
    clearAlerts();
    setBusyId(booking.id);
    try {
      const res = await fetch(`/api/host/bookings/${booking.id}/checkin`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not check in booking.");
        return;
      }
      setFeedback(`Checked in ${booking.plateNumber} (${booking.referenceCode}).`);
      await refreshOverview();
    } finally {
      setBusyId(null);
    }
  }

  async function handleQuickCheckOut(booking: HostBookingItem) {
    clearAlerts();
    if (booking.isOpenTime) {
      setScannerOpen(true);
      return;
    }
    setBusyId(booking.id);
    try {
      const res = await fetch(`/api/host/bookings/${booking.id}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentMethod: "WALLET" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not check out booking.");
        return;
      }
      setFeedback(
        `Checked out ${booking.plateNumber} (${booking.referenceCode}). Net earnings settled to your balance.`,
      );
      await refreshOverview();
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkNoShow(booking: HostBookingItem) {
    clearAlerts();
    setBusyId(booking.id);
    try {
      const res = await fetch(`/api/host/bookings/${booking.id}/noshow`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not settle no-show booking.");
        return;
      }
      setFeedback(
        `Settled ${booking.referenceCode} as no-show. Net payout unlocked to your balance.`,
      );
      await refreshOverview();
    } finally {
      setBusyId(null);
    }
  }

  async function handleHostCancelBooking(booking: HostBookingItem) {
    const confirmed = window.confirm(
      `Cancel ${booking.referenceCode} (${booking.plateNumber})? Paid reservations will be 100% refunded to the driver's SanPark Wallet.`,
    );
    if (!confirmed) return;

    clearAlerts();
    setBusyId(booking.id);
    try {
      const res = await fetch(`/api/host/bookings/${booking.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Cancelled by host prior to arrival." }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not cancel booking.");
        return;
      }
      const refunded = data.refundedAmount ?? 0;
      setFeedback(
        refunded > 0
          ? `Cancelled ${booking.referenceCode} and refunded ${formatPeso(refunded)} to driver's wallet.`
          : `Cancelled ${booking.referenceCode}.`,
      );
      await refreshOverview();
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateLot(e: React.FormEvent) {
    e.preventDefault();
    clearAlerts();
    setBusyId("create-lot");
    try {
      const res = await fetch("/api/host/establishments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newLot,
          lat: Number(newLot.lat),
          lng: Number(newLot.lng),
          hourlyRate: Number(newLot.hourlyRate),
          motorcycleRate: Number(newLot.motorcycleRate),
          totalSlots: Number(newLot.totalSlots),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not submit parking lot.");
        return;
      }
      setShowAddLot(false);
      setNewLot({
        name: "",
        area: "San Juan",
        address: "",
        lat: "14.6035",
        lng: "121.0390",
        hourlyRate: "50",
        motorcycleRate: "25",
        totalSlots: "15",
        openTime: "06:00",
        closeTime: "22:00",
        isCovered: true,
        supportsMotorcycle: true,
        hasCctv: true,
        hasPwdAccess: false,
        description: "",
        instructions:
          "Show your SanPark QR pass to the gate attendant on arrival.",
      });
      setFeedback(
        "Listing submitted! It is now Pending Admin Approval before appearing publicly on the map.",
      );
      await refreshOverview();
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleLotActive(lot: HostLotItem) {
    clearAlerts();
    setBusyId(lot.id);
    try {
      const res = await fetch(`/api/host/establishments/${lot.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !lot.isActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not update lot status.");
        return;
      }
      setFeedback(
        !lot.isActive
          ? `${lot.name} resumed for bookings.`
          : `${lot.name} paused — hidden from new bookings.`,
      );
      await refreshOverview();
    } finally {
      setBusyId(null);
    }
  }

  function openEditModal(lot: HostLotItem) {
    setEditingLot(lot);
    setEditForm({
      name: lot.name,
      area: lot.area,
      address: lot.address,
      lat: String(lot.lat),
      lng: String(lot.lng),
      hourlyRate: String(lot.hourlyRate),
      motorcycleRate: String(lot.motorcycleRate),
      totalSlots: String(lot.totalSlots),
      openTime: lot.openTime,
      closeTime: lot.closeTime,
      description: lot.description,
      instructions: lot.instructions,
      isCovered: lot.isCovered,
      supportsMotorcycle: lot.supportsMotorcycle,
      hasCctv: lot.hasCctv,
      hasPwdAccess: lot.hasPwdAccess,
    });
  }

  async function handleSaveLotEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingLot) return;
    clearAlerts();
    setBusyId(editingLot.id);
    try {
      const res = await fetch(`/api/host/establishments/${editingLot.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editForm.name.trim(),
          area: editForm.area.trim(),
          address: editForm.address.trim(),
          lat: Number(editForm.lat),
          lng: Number(editForm.lng),
          hourlyRate: Number(editForm.hourlyRate),
          motorcycleRate: Number(editForm.motorcycleRate),
          totalSlots: Number(editForm.totalSlots),
          openTime: editForm.openTime,
          closeTime: editForm.closeTime,
          description: editForm.description.trim(),
          instructions: editForm.instructions.trim(),
          isCovered: editForm.isCovered,
          supportsMotorcycle: editForm.supportsMotorcycle,
          hasCctv: editForm.hasCctv,
          hasPwdAccess: editForm.hasPwdAccess,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not save lot changes.");
        return;
      }
      setEditingLot(null);
      setFeedback(
        data.reReviewTriggered
          ? "Changes saved. Because identity or location changed, this listing is now Pending Admin Review."
          : "Operational settings saved.",
      );
      await refreshOverview();
    } finally {
      setBusyId(null);
    }
  }

  async function handleSubmitPayout(e: React.FormEvent) {
    e.preventDefault();
    clearAlerts();
    setBusyId("payout");
    try {
      const res = await fetch("/api/host/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(payoutAmount),
          method: payoutMethod,
          accountName: payoutAccountName.trim(),
          accountNumber: payoutAccountNumber.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not request payout.");
        return;
      }
      setPayoutAmount("");
      setPayoutAccountName("");
      setPayoutAccountNumber("");
      setFeedback(
        "Payout request submitted! Funds are locked until SanPark Admin marks it paid.",
      );
      await refreshOverview();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* KPI Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
            Withdrawable Balance
          </p>
          <p
            className={`mt-2 font-mono text-3xl font-extrabold tabular-nums ${
              metrics.hostBalance < 0 ? "text-rose-700" : "text-[#0B0B0D]"
            }`}
          >
            {formatPeso(metrics.hostBalance)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Platform commission: {metrics.commissionRatePercent}%
          </p>
        </div>

        <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
            Pending Earnings
          </p>
          <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums text-amber-700">
            {formatPeso(metrics.pendingEarnings)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Unlocks once bookings complete
          </p>
        </div>

        <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
            Checked In Now
          </p>
          <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums text-emerald-700">
            {metrics.checkedInCount}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {metrics.confirmedCount} upcoming confirmed
          </p>
        </div>

        <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
            Active Occupancy
          </p>
          <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums text-[#FE181A]">
            {metrics.totalOccupied} / {metrics.totalCapacity}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Across approved active lots
          </p>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-900">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("gate")}
          className={`inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full px-5 text-sm font-bold transition ${
            activeTab === "gate"
              ? "bg-[#0B0B0D] text-white"
              : "border border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300"
          }`}
        >
          <QrCode className="h-4 w-4 text-[#FE181A]" />
          <span>Gate &amp; Bookings</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("lots")}
          className={`inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full px-5 text-sm font-bold transition ${
            activeTab === "lots"
              ? "bg-[#0B0B0D] text-white"
              : "border border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300"
          }`}
        >
          <Building2 className="h-4 w-4 text-[#FE181A]" />
          <span>My Parking Lots ({lots.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("earnings")}
          className={`inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full px-5 text-sm font-bold transition ${
            activeTab === "earnings"
              ? "bg-[#0B0B0D] text-white"
              : "border border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300"
          }`}
        >
          <Wallet className="h-4 w-4 text-[#FE181A]" />
          <span>Earnings &amp; Payouts</span>
        </button>
      </div>

      {/* TAB 1: Gate & Bookings */}
      {activeTab === "gate" && (
        <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0B0B0D]">
                Gate Check-In &amp; Reservations
              </h2>
              <p className="text-sm text-zinc-600">
                Scan driver QR passes or manage arrivals strictly for your own parking establishments.
              </p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#FE181A] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#D91012]"
              >
                <QrCode className="h-4 w-4" />
                <span>Scan QR Pass</span>
              </button>

              <select
                value={selectedLotFilter}
                onChange={(e) => setSelectedLotFilter(e.target.value)}
                aria-label="Filter by lot"
                className="min-h-[44px] rounded-2xl border border-zinc-300 bg-[#F5F5F7] px-3 text-sm font-medium text-[#0B0B0D] focus:border-[#FE181A] focus:bg-white focus:outline-none"
              >
                <option value="ALL">All my lots</option>
                {lots.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-zinc-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Code, plate, or driver..."
                  className="min-h-[44px] w-full rounded-2xl border border-zinc-300 bg-[#F5F5F7] pl-10 pr-3.5 text-sm text-[#0B0B0D] focus:border-[#FE181A] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            {filteredBookings.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-zinc-200 bg-[#F5F5F7] py-10 text-center text-sm text-zinc-500">
                No matching reservations for your parking lots.
              </p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-200 text-xs font-bold uppercase tracking-wider text-zinc-500">
                  <tr>
                    <th className="py-3 pr-4">Code</th>
                    <th className="py-3 pr-4">Driver &amp; Plate</th>
                    <th className="py-3 pr-4">Lot &amp; Schedule</th>
                    <th className="py-3 pr-4">Gross / Net</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {filteredBookings.map((b) => {
                    const isPastEnd =
                      !b.isOpenTime &&
                      b.status === "CONFIRMED" &&
                      b.endTime !== null &&
                      new Date(b.endTime).getTime() <= nowMs;

                    return (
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
                            {b.user.vehicleDetails
                              ? ` · ${b.user.vehicleDetails}`
                              : ""}
                          </div>
                          <span
                            className={`mt-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                              b.user.kycStatus === "VERIFIED"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : b.user.kycStatus === "REJECTED"
                                  ? "border-rose-200 bg-rose-50 text-rose-700"
                                  : "border-amber-200 bg-amber-50 text-amber-800"
                            }`}
                          >
                            <ShieldCheck className="h-3 w-3" />
                            {b.user.kycStatus === "VERIFIED"
                              ? "Verified"
                              : b.user.kycStatus === "REJECTED"
                                ? "KYC Rejected"
                                : "Pending Review"}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4">
                          <p className="font-semibold text-[#0B0B0D]">
                            {b.establishment.name}
                          </p>
                          <p className="text-xs text-zinc-500">
                            {formatTimeRange(b.startTime, b.endTime)}
                          </p>
                        </td>
                        <td className="py-3.5 pr-4 font-mono tabular-nums">
                          <div className="font-bold text-[#0B0B0D]">
                            {formatPeso(b.totalAmount)}
                          </div>
                          {b.settledToHostAt ? (
                            <div className="font-sans text-[11px] font-semibold text-emerald-700">
                              Net {formatPeso(b.hostNetAmount)} ({b.commissionRatePercent}% fee)
                            </div>
                          ) : b.isOpenTime && b.status === "CHECKED_IN" ? (
                            <div className="font-sans text-[11px] font-semibold text-amber-700">
                              Est. exit due:{" "}
                              {formatPeso(
                                calculateOpenTimeBilling(
                                  b.startTime,
                                  new Date(),
                                  b.hourlyRateApplied,
                                  b.depositAmount,
                                ).balanceDue,
                              )}
                            </div>
                          ) : null}
                        </td>
                        <td className="py-3.5 pr-4">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                              b.status === "CONFIRMED" ||
                              b.status === "CHECKED_IN"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : b.status === "PENDING"
                                  ? "border-amber-200 bg-amber-50 text-amber-800"
                                  : "border-zinc-200 bg-zinc-100 text-zinc-600"
                            }`}
                          >
                            {b.status.replace("_", " ")}
                          </span>
                        </td>
                        <td className="py-3.5">
                          <div className="flex flex-wrap gap-1.5">
                            {b.status === "CONFIRMED" && (
                              <>
                                <button
                                  type="button"
                                  disabled={busyId === b.id}
                                  onClick={() => handleQuickCheckIn(b)}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#FE181A] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#D91012] disabled:opacity-60"
                                >
                                  <LogIn className="h-3 w-3" />
                                  <span>Check In</span>
                                </button>
                                {isPastEnd && (
                                  <button
                                    type="button"
                                    disabled={busyId === b.id}
                                    onClick={() => handleMarkNoShow(b)}
                                    className="cursor-pointer rounded-full bg-[#0B0B0D] px-3 py-1.5 text-xs font-bold text-white hover:bg-zinc-800 disabled:opacity-60"
                                  >
                                    No-Show
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={busyId === b.id}
                                  onClick={() => handleHostCancelBooking(b)}
                                  className="cursor-pointer rounded-full border border-zinc-300 px-3 py-1.5 text-xs font-bold text-zinc-700 hover:border-rose-300 hover:text-rose-700 disabled:opacity-60"
                                >
                                  Cancel
                                </button>
                              </>
                            )}
                            {b.status === "CHECKED_IN" && (
                              <button
                                type="button"
                                disabled={busyId === b.id}
                                onClick={() => handleQuickCheckOut(b)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#0B0B0D] px-3 py-1.5 text-xs font-bold text-white hover:bg-zinc-800 disabled:opacity-60"
                              >
                                <LogOut className="h-3 w-3" />
                                <span>
                                  {b.isOpenTime ? "Settle & Exit" : "Check Out"}
                                </span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}

      {/* TAB 2: My Parking Lots */}
      {activeTab === "lots" && (
        <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0B0B0D]">
                My Parking Lots
              </h2>
              <p className="text-sm text-zinc-600">
                Rates, slots, hours, and instructions update immediately. Changing a lot&apos;s name, area, address, or map pin triggers Admin re-review.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddLot((prev) => !prev)}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full bg-[#0B0B0D] px-5 text-sm font-bold text-white hover:bg-zinc-800"
            >
              <Plus className="h-4 w-4 text-[#FE181A]" />
              <span>{showAddLot ? "Close Form" : "List New Parking Lot"}</span>
            </button>
          </div>

          {showAddLot && (
            <form
              onSubmit={handleCreateLot}
              className="mt-5 space-y-3 rounded-2xl border border-zinc-200 bg-[#F5F5F7] p-5"
            >
              <p className="text-xs font-semibold text-zinc-600">
                New listings start as <span className="font-bold text-amber-800">PENDING</span> and go live on the public map once approved by SanPark Admin.
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  required
                  placeholder="Parking lot name"
                  value={newLot.name}
                  onChange={(e) => setNewLot({ ...newLot, name: e.target.value })}
                  className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[#FE181A] focus:outline-none"
                />
                <input
                  required
                  placeholder="Area / City (e.g. San Juan)"
                  value={newLot.area}
                  onChange={(e) => setNewLot({ ...newLot, area: e.target.value })}
                  className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[#FE181A] focus:outline-none"
                />
                <input
                  required
                  placeholder="Full street address"
                  value={newLot.address}
                  onChange={(e) =>
                    setNewLot({ ...newLot, address: e.target.value })
                  }
                  className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[#FE181A] focus:outline-none"
                />
                <input
                  required
                  type="number"
                  step="any"
                  placeholder="Latitude"
                  value={newLot.lat}
                  onChange={(e) => setNewLot({ ...newLot, lat: e.target.value })}
                  className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[#FE181A] focus:outline-none"
                />
                <input
                  required
                  type="number"
                  step="any"
                  placeholder="Longitude"
                  value={newLot.lng}
                  onChange={(e) => setNewLot({ ...newLot, lng: e.target.value })}
                  className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[#FE181A] focus:outline-none"
                />
                <input
                  required
                  type="number"
                  min={1}
                  placeholder="Total slots"
                  value={newLot.totalSlots}
                  onChange={(e) =>
                    setNewLot({ ...newLot, totalSlots: e.target.value })
                  }
                  className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[#FE181A] focus:outline-none"
                />
                <input
                  required
                  type="number"
                  min={10}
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
                  min={5}
                  placeholder="Motorcycle rate (PHP/hr)"
                  value={newLot.motorcycleRate}
                  onChange={(e) =>
                    setNewLot({ ...newLot, motorcycleRate: e.target.value })
                  }
                  className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[#FE181A] focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    placeholder="Open (06:00)"
                    value={newLot.openTime}
                    onChange={(e) =>
                      setNewLot({ ...newLot, openTime: e.target.value })
                    }
                    className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[#FE181A] focus:outline-none"
                  />
                  <input
                    required
                    placeholder="Close (22:00)"
                    value={newLot.closeTime}
                    onChange={(e) =>
                      setNewLot({ ...newLot, closeTime: e.target.value })
                    }
                    className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[#FE181A] focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <textarea
                  required
                  rows={2}
                  placeholder="Description (e.g. Shaded driveway spaces near MRT...)"
                  value={newLot.description}
                  onChange={(e) =>
                    setNewLot({ ...newLot, description: e.target.value })
                  }
                  className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-[#FE181A] focus:outline-none"
                />
                <textarea
                  required
                  rows={2}
                  placeholder="Gate entry instructions"
                  value={newLot.instructions}
                  onChange={(e) =>
                    setNewLot({ ...newLot, instructions: e.target.value })
                  }
                  className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-[#FE181A] focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-zinc-700">
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={newLot.isCovered}
                    onChange={(e) =>
                      setNewLot({ ...newLot, isCovered: e.target.checked })
                    }
                  />
                  Covered
                </label>
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={newLot.supportsMotorcycle}
                    onChange={(e) =>
                      setNewLot({
                        ...newLot,
                        supportsMotorcycle: e.target.checked,
                      })
                    }
                  />
                  Supports Motorcycles
                </label>
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={newLot.hasCctv}
                    onChange={(e) =>
                      setNewLot({ ...newLot, hasCctv: e.target.checked })
                    }
                  />
                  24/7 CCTV
                </label>
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={newLot.hasPwdAccess}
                    onChange={(e) =>
                      setNewLot({ ...newLot, hasPwdAccess: e.target.checked })
                    }
                  />
                  PWD Access
                </label>
                <button
                  type="submit"
                  disabled={busyId === "create-lot"}
                  className="ml-auto min-h-[44px] cursor-pointer rounded-full bg-[#FE181A] px-6 text-sm font-bold text-white hover:bg-[#D91012] disabled:opacity-60"
                >
                  {busyId === "create-lot"
                    ? "Submitting..."
                    : "Submit for Approval"}
                </button>
              </div>
            </form>
          )}

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {lots.map((lot) => (
              <div
                key={lot.id}
                className="flex flex-col gap-3 rounded-2xl border border-zinc-200 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#D91012]">
                        {lot.area}
                      </p>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${approvalBadgeClass(lot.approvalStatus)}`}
                      >
                        {lot.approvalStatus}
                      </span>
                    </div>
                    <h3 className="mt-0.5 font-display text-base font-bold text-[#0B0B0D]">
                      {lot.name}
                    </h3>
                    <p className="text-xs text-zinc-500">{lot.address}</p>
                    <p className="mt-1 font-mono text-xs text-zinc-600">
                      Open now: {lot.availableNow} / {lot.totalSlots} slots ·{" "}
                      {formatPeso(lot.hourlyRate)}/hr car ·{" "}
                      {formatPeso(lot.motorcycleRate)}/hr moto
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={
                      busyId === lot.id || lot.approvalStatus === "SUSPENDED"
                    }
                    onClick={() => handleToggleLotActive(lot)}
                    className={`shrink-0 cursor-pointer rounded-full border px-3 py-1 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50 ${
                      lot.isActive
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-zinc-200 bg-zinc-100 text-zinc-600"
                    }`}
                  >
                    {lot.isActive ? "Active" : "Paused"}
                  </button>
                </div>

                {lot.adminNote && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    <span className="font-bold">Admin note:</span> {lot.adminNote}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3">
                  <button
                    type="button"
                    disabled={lot.approvalStatus === "SUSPENDED"}
                    onClick={() => openEditModal(lot)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-zinc-300 px-3.5 py-1.5 text-xs font-bold text-[#0B0B0D] hover:border-[#FE181A] hover:text-[#D91012] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>Edit Listing</span>
                  </button>
                  <Link
                    href={`/parking/${lot.slug}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F7] px-3.5 py-1.5 text-xs font-bold text-zinc-700 hover:bg-zinc-200"
                  >
                    <span>Preview</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 3: Earnings & Payouts */}
      {activeTab === "earnings" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm lg:col-span-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF1F1] text-[#FE181A]">
                <Banknote className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#0B0B0D]">
                  Request Payout
                </h2>
                <p className="text-xs text-zinc-500">
                  Available:{" "}
                  <span className="font-mono font-bold text-[#0B0B0D]">
                    {formatPeso(metrics.hostBalance)}
                  </span>
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitPayout} className="mt-5 space-y-3.5">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Amount (PHP)
                </span>
                <input
                  required
                  type="number"
                  min={1}
                  max={Math.max(1, metrics.hostBalance)}
                  step={1}
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(e.target.value)}
                  placeholder="Enter amount"
                  className="min-h-[46px] rounded-2xl border border-zinc-300 bg-[#F5F5F7] px-3.5 font-mono text-sm font-bold text-[#0B0B0D] focus:border-[#FE181A] focus:bg-white focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Payout Channel
                </span>
                <select
                  value={payoutMethod}
                  onChange={(e) =>
                    setPayoutMethod(
                      e.target.value as "GCASH" | "MAYA" | "BANK",
                    )
                  }
                  className="min-h-[46px] rounded-2xl border border-zinc-300 bg-[#F5F5F7] px-3.5 text-sm font-semibold text-[#0B0B0D] focus:border-[#FE181A] focus:bg-white focus:outline-none"
                >
                  <option value="GCASH">GCash</option>
                  <option value="MAYA">Maya</option>
                  <option value="BANK">Bank Transfer</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Account Name
                </span>
                <input
                  required
                  value={payoutAccountName}
                  onChange={(e) => setPayoutAccountName(e.target.value)}
                  placeholder="Carlos Mendoza"
                  className="min-h-[46px] rounded-2xl border border-zinc-300 bg-[#F5F5F7] px-3.5 text-sm text-[#0B0B0D] focus:border-[#FE181A] focus:bg-white focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Account / Mobile Number
                </span>
                <input
                  required
                  value={payoutAccountNumber}
                  onChange={(e) => setPayoutAccountNumber(e.target.value)}
                  placeholder="0917 555 0161"
                  className="min-h-[46px] rounded-2xl border border-zinc-300 bg-[#F5F5F7] px-3.5 font-mono text-sm text-[#0B0B0D] focus:border-[#FE181A] focus:bg-white focus:outline-none"
                />
              </label>

              <button
                type="submit"
                disabled={busyId === "payout" || metrics.hostBalance < 1}
                className="min-h-[48px] w-full cursor-pointer rounded-full bg-[#FE181A] px-5 text-sm font-bold text-white hover:bg-[#D91012] disabled:cursor-not-allowed disabled:bg-zinc-300"
              >
                {busyId === "payout"
                  ? "Submitting..."
                  : metrics.hostBalance < 1
                    ? "No withdrawable balance yet"
                    : "Submit Payout Request"}
              </button>
            </form>

            <div className="mt-6 border-t border-zinc-100 pt-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Total Net Earned (Settled)
              </h3>
              <p className="mt-1 font-mono text-xl font-extrabold text-[#0B0B0D]">
                {formatPeso(metrics.totalNetEarned)}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                On cash Open-Time exits, SanPark deducts only the commission from your payout balance because you hold the exit cash.
              </p>
            </div>
          </section>

          <div className="space-y-6 lg:col-span-7">
            <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
              <h2 className="font-display text-lg font-bold text-[#0B0B0D]">
                Payout Requests
              </h2>
              {payouts.length === 0 ? (
                <p className="mt-3 text-sm text-zinc-500">
                  No payout requests submitted yet.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-zinc-200 text-xs font-bold uppercase tracking-wider text-zinc-500">
                      <tr>
                        <th className="py-2 pr-3">Channel</th>
                        <th className="py-2 pr-3">Amount</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2">Reference / Note</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {payouts.map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 pr-3">
                            <p className="font-bold text-[#0B0B0D]">{p.method}</p>
                            <p className="text-xs text-zinc-500">
                              {p.accountName} · {p.accountNumber}
                            </p>
                          </td>
                          <td className="py-3 pr-3 font-mono font-bold">
                            {formatPeso(p.amount)}
                          </td>
                          <td className="py-3 pr-3">
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                                p.status === "PAID"
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                  : p.status === "REJECTED"
                                    ? "border-rose-200 bg-rose-50 text-rose-700"
                                    : "border-amber-200 bg-amber-50 text-amber-800"
                              }`}
                            >
                              {p.status}
                            </span>
                          </td>
                          <td className="py-3 text-xs text-zinc-600">
                            {p.adminReference || p.adminNote || "Awaiting Admin"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
              <h2 className="font-display text-lg font-bold text-[#0B0B0D]">
                Host Ledger
              </h2>
              {ledger.length === 0 ? (
                <p className="mt-3 text-sm text-zinc-500">
                  Completed bookings and payouts will appear here.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-zinc-200 text-xs font-bold uppercase tracking-wider text-zinc-500">
                      <tr>
                        <th className="py-2 pr-3">Entry</th>
                        <th className="py-2 pr-3">Delta</th>
                        <th className="py-2">Balance After</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {ledger.map((entry) => (
                        <tr key={entry.id}>
                          <td className="py-3 pr-3">
                            <p className="font-semibold text-[#0B0B0D]">
                              {entry.description}
                            </p>
                            <p className="text-[11px] text-zinc-500">
                              {entry.type.replace("_", " ")} ·{" "}
                              {new Date(entry.createdAt).toLocaleString()}
                            </p>
                          </td>
                          <td
                            className={`py-3 pr-3 font-mono font-bold tabular-nums ${
                              entry.amount >= 0
                                ? "text-emerald-700"
                                : "text-rose-700"
                            }`}
                          >
                            {entry.amount >= 0 ? "+" : ""}
                            {formatPeso(entry.amount)}
                          </td>
                          <td className="py-3 font-mono font-semibold tabular-nums text-[#0B0B0D]">
                            {formatPeso(entry.balanceAfter)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Edit Lot Modal */}
      {editingLot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingLot(null);
          }}
        >
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0B0B0D]">
                  Edit {editingLot.name}
                </h2>
                <p className="mt-1 text-xs text-zinc-600">
                  Changing Name, Area, Address, or Lat/Lng will put this lot back into{" "}
                  <span className="font-bold text-amber-800">PENDING</span> Admin review.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingLot(null)}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-zinc-200 text-zinc-500 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveLotEdit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                  Name *
                  <input
                    required
                    value={editForm.name}
                    onChange={(e) =>
                      setEditForm({ ...editForm, name: e.target.value })
                    }
                    className="min-h-[42px] rounded-xl border border-zinc-300 px-3 text-sm font-normal text-[#0B0B0D]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                  Area *
                  <input
                    required
                    value={editForm.area}
                    onChange={(e) =>
                      setEditForm({ ...editForm, area: e.target.value })
                    }
                    className="min-h-[42px] rounded-xl border border-zinc-300 px-3 text-sm font-normal text-[#0B0B0D]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600 sm:col-span-2">
                  Address *
                  <input
                    required
                    value={editForm.address}
                    onChange={(e) =>
                      setEditForm({ ...editForm, address: e.target.value })
                    }
                    className="min-h-[42px] rounded-xl border border-zinc-300 px-3 text-sm font-normal text-[#0B0B0D]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                  Latitude *
                  <input
                    required
                    type="number"
                    step="any"
                    value={editForm.lat}
                    onChange={(e) =>
                      setEditForm({ ...editForm, lat: e.target.value })
                    }
                    className="min-h-[42px] rounded-xl border border-zinc-300 px-3 text-sm font-normal text-[#0B0B0D]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                  Longitude *
                  <input
                    required
                    type="number"
                    step="any"
                    value={editForm.lng}
                    onChange={(e) =>
                      setEditForm({ ...editForm, lng: e.target.value })
                    }
                    className="min-h-[42px] rounded-xl border border-zinc-300 px-3 text-sm font-normal text-[#0B0B0D]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                  Car Rate (PHP/hr)
                  <input
                    required
                    type="number"
                    min={10}
                    value={editForm.hourlyRate}
                    onChange={(e) =>
                      setEditForm({ ...editForm, hourlyRate: e.target.value })
                    }
                    className="min-h-[42px] rounded-xl border border-zinc-300 px-3 text-sm font-normal text-[#0B0B0D]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                  Motorcycle Rate (PHP/hr)
                  <input
                    required
                    type="number"
                    min={5}
                    value={editForm.motorcycleRate}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        motorcycleRate: e.target.value,
                      })
                    }
                    className="min-h-[42px] rounded-xl border border-zinc-300 px-3 text-sm font-normal text-[#0B0B0D]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                  Total Slots
                  <input
                    required
                    type="number"
                    min={1}
                    value={editForm.totalSlots}
                    onChange={(e) =>
                      setEditForm({ ...editForm, totalSlots: e.target.value })
                    }
                    className="min-h-[42px] rounded-xl border border-zinc-300 px-3 text-sm font-normal text-[#0B0B0D]"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                    Open Time
                    <input
                      required
                      value={editForm.openTime}
                      onChange={(e) =>
                        setEditForm({ ...editForm, openTime: e.target.value })
                      }
                      className="min-h-[42px] rounded-xl border border-zinc-300 px-3 text-sm font-normal text-[#0B0B0D]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                    Close Time
                    <input
                      required
                      value={editForm.closeTime}
                      onChange={(e) =>
                        setEditForm({ ...editForm, closeTime: e.target.value })
                      }
                      className="min-h-[42px] rounded-xl border border-zinc-300 px-3 text-sm font-normal text-[#0B0B0D]"
                    />
                  </label>
                </div>
              </div>

              <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                Description
                <textarea
                  required
                  rows={2}
                  value={editForm.description}
                  onChange={(e) =>
                    setEditForm({ ...editForm, description: e.target.value })
                  }
                  className="rounded-xl border border-zinc-300 px-3 py-2 text-sm font-normal text-[#0B0B0D]"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                Entry Instructions
                <textarea
                  required
                  rows={2}
                  value={editForm.instructions}
                  onChange={(e) =>
                    setEditForm({ ...editForm, instructions: e.target.value })
                  }
                  className="rounded-xl border border-zinc-300 px-3 py-2 text-sm font-normal text-[#0B0B0D]"
                />
              </label>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingLot(null)}
                  className="min-h-[44px] cursor-pointer rounded-full border border-zinc-300 px-5 text-sm font-bold text-zinc-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === editingLot.id}
                  className="min-h-[44px] cursor-pointer rounded-full bg-[#FE181A] px-6 text-sm font-bold text-white hover:bg-[#D91012] disabled:opacity-60"
                >
                  {busyId === editingLot.id ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <QrGateScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onBookingUpdated={async (msg) => {
          setFeedback(msg);
          await refreshOverview();
        }}
      />
    </div>
  );
}
