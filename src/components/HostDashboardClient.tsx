"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  ExternalLink,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import {
  calculateOpenTimeBilling,
  formatPeso,
  formatTimeRange,
} from "@/lib/format";
import {
  LotPhotoUploader,
  type CoverSelection,
  type ExistingLotImage,
} from "./LotPhotoUploader";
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
  googleMapsUrl: string | null;
  driveUrl: string | null;
  imageUrl: string;
  images: ExistingLotImage[];
  occupiedNow: number;
  availableNow: number;
  activeBookingCount: number;
  totalBookingCount: number;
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
  const searchParams = useSearchParams();
  const rawTab = searchParams.get("tab");
  const activeTab: "overview" | "gate" | "lots" | "earnings" =
    rawTab === "gate" || rawTab === "lots" || rawTab === "earnings"
      ? rawTab
      : "overview";

  const [metrics, setMetrics] = useState<HostMetrics>(initialMetrics);
  const [bookings, setBookings] = useState<HostBookingItem[]>(initialBookings);
  const [lots, setLots] = useState<HostLotItem[]>(initialLots);
  const [ledger, setLedger] = useState<HostLedgerItem[]>(initialLedger);
  const [payouts, setPayouts] = useState<HostPayoutItem[]>(initialPayouts);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLotFilter, setSelectedLotFilter] = useState<string>("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [manualScannerOpen, setManualScannerOpen] = useState(false);
  const isUrlScan = searchParams.get("scan") === "1";
  const scannerOpen = manualScannerOpen || isUrlScan;
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  function handleCloseScanner() {
    setManualScannerOpen(false);
    if (isUrlScan) {
      const nextParams = new URLSearchParams(searchParams.toString());
      nextParams.delete("scan");
      const qs = nextParams.toString();
      window.history.replaceState(null, "", qs ? `/host?${qs}` : "/host");
    }
  }

  // Add lot form state
  const [showAddLot, setShowAddLot] = useState(false);
  const [newLot, setNewLot] = useState({
    name: "",
    area: "San Juan",
    address: "",
    googleMapsUrl: "",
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
    instructions: "",
  });
  const [newLotFiles, setNewLotFiles] = useState<File[]>([]);
  const [newLotCover, setNewLotCover] = useState<CoverSelection>(null);

  // Edit lot modal state
  const [editingLot, setEditingLot] = useState<HostLotItem | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    area: "",
    address: "",
    googleMapsUrl: "",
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
  const [editNewFiles, setEditNewFiles] = useState<File[]>([]);
  const [editRemovedImageIds, setEditRemovedImageIds] = useState<string[]>([]);
  const [editCover, setEditCover] = useState<CoverSelection>(null);

  // Delete lot confirmation modal state
  const [deletingLot, setDeletingLot] = useState<HostLotItem | null>(null);
  const [deleteModalError, setDeleteModalError] = useState<string | null>(null);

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
      setManualScannerOpen(true);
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
      const formData = new FormData();
      formData.append("name", newLot.name.trim());
      formData.append("area", newLot.area.trim());
      formData.append("address", newLot.address.trim());
      formData.append("googleMapsUrl", newLot.googleMapsUrl.trim());
      formData.append("hourlyRate", newLot.hourlyRate);
      formData.append("motorcycleRate", newLot.motorcycleRate);
      formData.append("totalSlots", newLot.totalSlots);
      formData.append("openTime", newLot.openTime);
      formData.append("closeTime", newLot.closeTime);
      formData.append("isCovered", String(newLot.isCovered));
      formData.append("supportsMotorcycle", String(newLot.supportsMotorcycle));
      formData.append("hasCctv", String(newLot.hasCctv));
      formData.append("hasPwdAccess", String(newLot.hasPwdAccess));
      formData.append("description", newLot.description.trim());
      formData.append("instructions", newLot.instructions.trim());
      if (newLotCover?.kind === "new") {
        formData.append("coverNewIndex", String(newLotCover.index));
      }
      newLotFiles.forEach((file) => formData.append("photos", file));

      const res = await fetch("/api/host/establishments", {
        method: "POST",
        body: formData,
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
        googleMapsUrl: "",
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
        instructions: "",
      });
      setNewLotFiles([]);
      setNewLotCover(null);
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
      googleMapsUrl: lot.googleMapsUrl ?? "",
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
    setEditNewFiles([]);
    setEditRemovedImageIds([]);
    setEditCover(
      lot.images.length > 0 ? { kind: "existing", id: lot.images[0].id } : null,
    );
  }

  async function handleSaveLotEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingLot) return;
    clearAlerts();
    setBusyId(editingLot.id);
    try {
      const formData = new FormData();
      formData.append("name", editForm.name.trim());
      formData.append("area", editForm.area.trim());
      formData.append("address", editForm.address.trim());
      formData.append("googleMapsUrl", editForm.googleMapsUrl.trim());
      formData.append("hourlyRate", editForm.hourlyRate);
      formData.append("motorcycleRate", editForm.motorcycleRate);
      formData.append("totalSlots", editForm.totalSlots);
      formData.append("openTime", editForm.openTime);
      formData.append("closeTime", editForm.closeTime);
      formData.append("description", editForm.description.trim());
      formData.append("instructions", editForm.instructions.trim());
      formData.append("isCovered", String(editForm.isCovered));
      formData.append("supportsMotorcycle", String(editForm.supportsMotorcycle));
      formData.append("hasCctv", String(editForm.hasCctv));
      formData.append("hasPwdAccess", String(editForm.hasPwdAccess));
      if (editRemovedImageIds.length > 0) {
        formData.append("removeImageIds", JSON.stringify(editRemovedImageIds));
      }
      if (editCover?.kind === "existing") {
        formData.append("coverImageId", editCover.id);
      } else if (editCover?.kind === "new") {
        formData.append("coverNewIndex", String(editCover.index));
      }
      editNewFiles.forEach((file) => formData.append("photos", file));

      const res = await fetch(`/api/host/establishments/${editingLot.id}`, {
        method: "PATCH",
        body: formData,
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
          : "Listing updated successfully.",
      );
      await refreshOverview();
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDeleteLot() {
    if (!deletingLot) return;
    clearAlerts();
    setDeleteModalError(null);
    setBusyId(`delete-${deletingLot.id}`);
    try {
      const res = await fetch(`/api/host/establishments/${deletingLot.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setDeleteModalError(data.error || "Could not delete parking lot.");
        if (typeof data.activeBookingCount === "number") {
          setDeletingLot((prev) =>
            prev
              ? { ...prev, activeBookingCount: data.activeBookingCount }
              : prev,
          );
          await refreshOverview();
        }
        return;
      }
      const mode = data.mode;
      const lotName = deletingLot.name;
      setDeletingLot(null);
      setEditingLot(null);
      setFeedback(
        mode === "soft"
          ? `"${lotName}" was archived. It is now hidden from drivers while past booking records and receipts remain preserved.`
          : `"${lotName}" was permanently deleted.`,
      );
      await refreshOverview();
    } finally {
      setBusyId(null);
    }
  }

  async function handlePauseFromDeleteModal() {
    if (!deletingLot) return;
    clearAlerts();
    setDeleteModalError(null);
    setBusyId(`pause-${deletingLot.id}`);
    try {
      const res = await fetch(`/api/host/establishments/${deletingLot.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: false }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDeleteModalError(data.error || "Could not pause parking lot.");
        return;
      }
      const lotName = deletingLot.name;
      setDeletingLot(null);
      setEditingLot(null);
      setFeedback(
        `${lotName} paused — hidden from new bookings. You can delete it once active bookings finish.`,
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

  const pendingPayoutCount = payouts.filter((p) => p.status === "PENDING").length;

  const recentBookingsPreview = [...bookings]
    .sort((a, b) => {
      const rank = (status: string) =>
        status === "CHECKED_IN" ? 0 : status === "CONFIRMED" ? 1 : 2;
      const diff = rank(a.status) - rank(b.status);
      if (diff !== 0) return diff;
      return new Date(b.startTime).getTime() - new Date(a.startTime).getTime();
    })
    .slice(0, 5);

  return (
    <>
      {activeTab === "overview" && (
        <div className="bg-[#0B0B0D] px-4 py-8 text-white sm:px-6">
          <div className="mx-auto flex max-w-7xl flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FE181A]">
                Host Operations
              </span>
              <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Parking Host Dashboard
              </h1>
              <p className="mt-1 text-sm text-zinc-400 sm:text-base">
                Run gate check-ins and check-outs for your lots, manage pricing and capacity, and request payouts from your settled net balance.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setManualScannerOpen(true)}
              className="inline-flex min-h-[48px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#FE181A] px-6 text-sm font-bold text-white shadow-[0_8px_20px_rgba(254,24,26,0.35)] transition hover:bg-[#D91012] sm:self-center"
            >
              <QrCode className="h-4 w-4" />
              <span>Scan QR Pass</span>
            </button>
          </div>
        </div>
      )}

      <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6">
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

      {/* TAB 0: Overview Dashboard */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* KPI Metrics */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              href="/host?tab=earnings"
              className="group rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:border-[#FE181A]"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Withdrawable Balance
                </p>
                <ArrowRight className="h-4 w-4 shrink-0 text-zinc-300 transition group-hover:translate-x-0.5 group-hover:text-[#FE181A]" />
              </div>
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
            </Link>

            <Link
              href="/host?tab=earnings"
              className="group rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:border-[#FE181A]"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Pending Earnings
                </p>
                <ArrowRight className="h-4 w-4 shrink-0 text-zinc-300 transition group-hover:translate-x-0.5 group-hover:text-[#FE181A]" />
              </div>
              <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums text-amber-700">
                {formatPeso(metrics.pendingEarnings)}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                {pendingPayoutCount > 0
                  ? `${pendingPayoutCount} pending payout${pendingPayoutCount === 1 ? "" : "s"}`
                  : "Unlocks once bookings complete"}
              </p>
            </Link>

            <Link
              href="/host?tab=gate"
              className="group rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:border-[#FE181A]"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Checked In Now
                </p>
                <ArrowRight className="h-4 w-4 shrink-0 text-zinc-300 transition group-hover:translate-x-0.5 group-hover:text-[#FE181A]" />
              </div>
              <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums text-emerald-700">
                {metrics.checkedInCount}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                {metrics.confirmedCount} upcoming confirmed
              </p>
            </Link>

            <Link
              href="/host?tab=lots"
              className="group rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:border-[#FE181A]"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Active Occupancy
                </p>
                <ArrowRight className="h-4 w-4 shrink-0 text-zinc-300 transition group-hover:translate-x-0.5 group-hover:text-[#FE181A]" />
              </div>
              <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums text-[#FE181A]">
                {metrics.totalOccupied} / {metrics.totalCapacity}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                {lots.length} {lots.length === 1 ? "listing" : "listings"} total
              </p>
            </Link>
          </div>

          {/* Summary Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Recent Bookings Preview */}
            <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm lg:col-span-7">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B0B0D]">
                    Recent Bookings
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Active check-ins and upcoming arrivals across your lots
                  </p>
                </div>
                <Link
                  href="/host?tab=gate"
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#D91012] hover:underline"
                >
                  <span>View all in Gate</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {recentBookingsPreview.length === 0 ? (
                <p className="mt-5 rounded-2xl border border-dashed border-zinc-200 bg-[#F5F5F7] py-10 text-center text-sm text-zinc-500">
                  No reservations yet. New driver bookings will show up here.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-zinc-100">
                  {recentBookingsPreview.map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#0B0B0D]">
                            {b.referenceCode}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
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
                        </div>
                        <p className="mt-0.5 truncate text-sm font-bold text-[#0B0B0D]">
                          {b.user.name} ·{" "}
                          <span className="font-mono text-xs font-semibold text-zinc-600">
                            {b.vehicleType} {b.plateNumber}
                          </span>
                        </p>
                        <p className="truncate text-xs text-zinc-500">
                          {b.establishment.name} ·{" "}
                          {formatTimeRange(b.startTime, b.endTime)}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {b.status === "CONFIRMED" && (
                          <button
                            type="button"
                            disabled={busyId === b.id}
                            onClick={() => handleQuickCheckIn(b)}
                            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full bg-[#FE181A] px-3.5 text-xs font-bold text-white hover:bg-[#D91012] disabled:opacity-60"
                          >
                            <LogIn className="h-3.5 w-3.5" />
                            <span>Check In</span>
                          </button>
                        )}
                        {b.status === "CHECKED_IN" && (
                          <button
                            type="button"
                            disabled={busyId === b.id}
                            onClick={() => handleQuickCheckOut(b)}
                            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full bg-[#0B0B0D] px-3.5 text-xs font-bold text-white hover:bg-zinc-800 disabled:opacity-60"
                          >
                            <LogOut className="h-3.5 w-3.5" />
                            <span>
                              {b.isOpenTime ? "Settle & Exit" : "Check Out"}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Lot Occupancy & Revenue Snapshot */}
            <div className="space-y-6 lg:col-span-5">
              <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-lg font-bold text-[#0B0B0D]">
                    Lot Occupancy
                  </h2>
                  <Link
                    href="/host?tab=lots"
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#D91012] hover:underline"
                  >
                    <span>Manage lots</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {lots.length === 0 ? (
                  <p className="mt-4 rounded-2xl border border-dashed border-zinc-200 bg-[#F5F5F7] py-8 text-center text-sm text-zinc-500">
                    No parking lots listed yet.
                  </p>
                ) : (
                  <div className="mt-4 space-y-4">
                    {lots.map((lot) => {
                      const pct =
                        lot.totalSlots > 0
                          ? Math.min(
                              100,
                              Math.round((lot.occupiedNow / lot.totalSlots) * 100),
                            )
                          : 0;
                      return (
                        <div key={lot.id} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-[#0B0B0D]">
                                {lot.name}
                              </p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${approvalBadgeClass(lot.approvalStatus)}`}
                                >
                                  {lot.approvalStatus}
                                </span>
                                {!lot.isActive && (
                                  <span className="rounded-full border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-[10px] font-bold uppercase text-zinc-600">
                                    Paused
                                  </span>
                                )}
                              </div>
                            </div>
                            <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-[#0B0B0D]">
                              {lot.occupiedNow} / {lot.totalSlots}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                            <div
                              className="h-full rounded-full bg-[#FE181A] transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF1F1] text-[#FE181A]">
                    <Wallet className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0B0B0D]">
                      Revenue &amp; Payouts
                    </h2>
                    <p className="text-xs text-zinc-500">
                      Settled earnings snapshot
                    </p>
                  </div>
                </div>

                <dl className="mt-4 space-y-3 border-t border-zinc-100 pt-4 text-sm">
                  <div className="flex items-center justify-between">
                    <dt className="text-zinc-600">Total Net Earned (Settled)</dt>
                    <dd className="font-mono font-extrabold tabular-nums text-[#0B0B0D]">
                      {formatPeso(metrics.totalNetEarned)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-zinc-600">Pending Earnings</dt>
                    <dd className="font-mono font-bold tabular-nums text-amber-700">
                      {formatPeso(metrics.pendingEarnings)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-zinc-600">Pending Payout Requests</dt>
                    <dd className="font-mono font-bold tabular-nums text-[#0B0B0D]">
                      {pendingPayoutCount}
                    </dd>
                  </div>
                </dl>

                <Link
                  href="/host?tab=earnings"
                  className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#0B0B0D] px-5 text-sm font-bold text-white transition hover:bg-zinc-800"
                >
                  <span>Request or view payouts</span>
                  <ArrowRight className="h-4 w-4 text-[#FE181A]" />
                </Link>
              </section>
            </div>
          </div>
        </div>
      )}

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
                onClick={() => setManualScannerOpen(true)}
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
              className="mt-5 space-y-6 rounded-2xl border border-zinc-200 bg-[#F5F5F7] p-5 sm:p-6"
            >
              <p className="text-xs font-semibold text-zinc-600">
                New listings start as <span className="font-bold text-amber-800">PENDING</span> and go live on the public map once approved by SanPark Admin.
              </p>

              {/* Section 1: Photos */}
              <div className="rounded-2xl border border-zinc-200 bg-white/70 p-4">
                <LotPhotoUploader
                  newFiles={newLotFiles}
                  onAddFiles={(files) => {
                    setNewLotFiles((prev) => {
                      const next = [...prev, ...files];
                      if (!newLotCover && next.length > 0) {
                        setNewLotCover({ kind: "new", index: 0 });
                      }
                      return next;
                    });
                  }}
                  onRemoveNew={(idx) => {
                    setNewLotFiles((prev) => prev.filter((_, i) => i !== idx));
                    setNewLotCover((prev) => {
                      if (prev?.kind !== "new") return prev;
                      if (prev.index === idx) return null;
                      if (prev.index > idx) {
                        return { kind: "new", index: prev.index - 1 };
                      }
                      return prev;
                    });
                  }}
                  coverSelection={newLotCover}
                  onSelectCover={(sel) => setNewLotCover(sel)}
                />
              </div>

              {/* Section 2: Basic Info */}
              <div className="space-y-3 border-t border-zinc-200 pt-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                  Basic Information
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                    Parking Lot Name *
                    <input
                      required
                      placeholder="e.g. Greenhills North Annex Parking"
                      value={newLot.name}
                      onChange={(e) => setNewLot({ ...newLot, name: e.target.value })}
                      className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 text-sm font-normal text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                    Area / City *
                    <input
                      required
                      placeholder="e.g. San Juan"
                      value={newLot.area}
                      onChange={(e) => setNewLot({ ...newLot, area: e.target.value })}
                      className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 text-sm font-normal text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600 sm:col-span-2">
                    Full Street Address *
                    <input
                      required
                      placeholder="Street, Barangay, City"
                      value={newLot.address}
                      onChange={(e) =>
                        setNewLot({ ...newLot, address: e.target.value })
                      }
                      className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 text-sm font-normal text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              {/* Section 3: Location */}
              <div className="space-y-3 border-t border-zinc-200 pt-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                  Location
                </h3>
                <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                  Google Maps Link *
                  <input
                    required
                    type="url"
                    placeholder="https://maps.app.goo.gl/... or https://www.google.com/maps/place/..."
                    value={newLot.googleMapsUrl}
                    onChange={(e) =>
                      setNewLot({ ...newLot, googleMapsUrl: e.target.value })
                    }
                    className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 text-sm font-normal text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
                  />
                  <span className="text-[11px] font-normal text-zinc-500">
                    Paste any Google Maps share or pin link — we automatically extract the exact coordinates and generate the one-tap Drive directions link.
                  </span>
                </label>
              </div>

              {/* Section 4: Rates, Capacity & Hours */}
              <div className="space-y-3 border-t border-zinc-200 pt-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                  Rates, Capacity &amp; Hours
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                    Total Slots *
                    <input
                      required
                      type="number"
                      min={1}
                      placeholder="15"
                      value={newLot.totalSlots}
                      onChange={(e) =>
                        setNewLot({ ...newLot, totalSlots: e.target.value })
                      }
                      className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 font-mono text-sm font-normal text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                    Car Rate (PHP/hr) *
                    <input
                      required
                      type="number"
                      min={10}
                      placeholder="50"
                      value={newLot.hourlyRate}
                      onChange={(e) =>
                        setNewLot({ ...newLot, hourlyRate: e.target.value })
                      }
                      className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 font-mono text-sm font-normal text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                    Motorcycle Rate (PHP/hr) *
                    <input
                      required
                      type="number"
                      min={5}
                      placeholder="25"
                      value={newLot.motorcycleRate}
                      onChange={(e) =>
                        setNewLot({ ...newLot, motorcycleRate: e.target.value })
                      }
                      className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 font-mono text-sm font-normal text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                    Open Time *
                    <input
                      required
                      placeholder="06:00"
                      value={newLot.openTime}
                      onChange={(e) =>
                        setNewLot({ ...newLot, openTime: e.target.value })
                      }
                      className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 font-mono text-sm font-normal text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                    Close Time *
                    <input
                      required
                      placeholder="22:00"
                      value={newLot.closeTime}
                      onChange={(e) =>
                        setNewLot({ ...newLot, closeTime: e.target.value })
                      }
                      className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 font-mono text-sm font-normal text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              {/* Section 5: About & Entry Instructions */}
              <div className="space-y-3 border-t border-zinc-200 pt-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                  About &amp; Entry Instructions
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                    About this parking lot *
                    <textarea
                      required
                      rows={3}
                      placeholder="Describe the space, surface, landmarks, security, and nearby establishments..."
                      value={newLot.description}
                      onChange={(e) =>
                        setNewLot({ ...newLot, description: e.target.value })
                      }
                      className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm font-normal text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                    <span>
                      Entry &amp; Gate Instructions{" "}
                      <span className="font-normal text-zinc-400">(optional)</span>
                    </span>
                    <textarea
                      rows={3}
                      placeholder="Optional — e.g. Show your SanPark QR pass to the gate attendant on arrival."
                      value={newLot.instructions}
                      onChange={(e) =>
                        setNewLot({ ...newLot, instructions: e.target.value })
                      }
                      className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm font-normal text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              {/* Section 6: Amenities & Submit */}
              <div className="space-y-4 border-t border-zinc-200 pt-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                  Amenities
                </h3>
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
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100">
                      <img
                        src={lot.imageUrl}
                        alt={lot.name}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#D91012]">
                          {lot.area}
                        </p>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${approvalBadgeClass(lot.approvalStatus)}`}
                        >
                          {lot.approvalStatus}
                        </span>
                        {lot.images.length > 0 && (
                          <span className="rounded-full bg-[#F5F5F7] px-2 py-0.5 text-[10px] font-bold text-zinc-600">
                            {lot.images.length}{" "}
                            {lot.images.length === 1 ? "photo" : "photos"}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-0.5 truncate font-display text-base font-bold text-[#0B0B0D]">
                        {lot.name}
                      </h3>
                      <p className="truncate text-xs text-zinc-500">{lot.address}</p>
                      <p className="mt-1 font-mono text-xs text-zinc-600">
                        Open now: {lot.availableNow} / {lot.totalSlots} slots ·{" "}
                        {formatPeso(lot.hourlyRate)}/hr car ·{" "}
                        {formatPeso(lot.motorcycleRate)}/hr moto
                      </p>
                    </div>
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
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-zinc-100 px-6 py-4">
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

            <form
              onSubmit={handleSaveLotEdit}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {/* Photos */}
              <div className="rounded-2xl border border-zinc-200 bg-[#F5F5F7] p-4">
                <LotPhotoUploader
                  existingImages={editingLot.images}
                  removedImageIds={editRemovedImageIds}
                  onRemoveExisting={(imgId) => {
                    setEditRemovedImageIds((prev) =>
                      prev.includes(imgId) ? prev : [...prev, imgId],
                    );
                    setEditCover((prev) =>
                      prev?.kind === "existing" && prev.id === imgId
                        ? null
                        : prev,
                    );
                  }}
                  newFiles={editNewFiles}
                  onAddFiles={(files) => {
                    setEditNewFiles((prev) => [...prev, ...files]);
                  }}
                  onRemoveNew={(idx) => {
                    setEditNewFiles((prev) => prev.filter((_, i) => i !== idx));
                    setEditCover((prev) => {
                      if (prev?.kind !== "new") return prev;
                      if (prev.index === idx) return null;
                      if (prev.index > idx) {
                        return { kind: "new", index: prev.index - 1 };
                      }
                      return prev;
                    });
                  }}
                  coverSelection={editCover}
                  onSelectCover={(sel) => setEditCover(sel)}
                />
              </div>

              {/* Basic Info */}
              <div className="space-y-3 border-t border-zinc-100 pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                  Basic Information
                </h3>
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
                </div>
              </div>

              {/* Location */}
              <div className="space-y-3 border-t border-zinc-100 pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                  Location
                </h3>
                <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                  <span>
                    Google Maps Link{" "}
                    {!editingLot.googleMapsUrl && (
                      <span className="font-normal text-zinc-400">(paste to update pin)</span>
                    )}
                  </span>
                  <input
                    type="url"
                    placeholder="https://maps.app.goo.gl/... or https://www.google.com/maps/place/..."
                    value={editForm.googleMapsUrl}
                    onChange={(e) =>
                      setEditForm({ ...editForm, googleMapsUrl: e.target.value })
                    }
                    className="min-h-[42px] rounded-xl border border-zinc-300 px-3 text-sm font-normal text-[#0B0B0D]"
                  />
                  <span className="text-[11px] font-normal text-zinc-500">
                    Updating this link automatically updates the map pin and Drive directions link.
                  </span>
                </label>
              </div>

              {/* Rates, Capacity & Hours */}
              <div className="space-y-3 border-t border-zinc-100 pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                  Rates, Capacity &amp; Hours
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                      className="min-h-[42px] rounded-xl border border-zinc-300 px-3 font-mono text-sm font-normal text-[#0B0B0D]"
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
                      className="min-h-[42px] rounded-xl border border-zinc-300 px-3 font-mono text-sm font-normal text-[#0B0B0D]"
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
                      className="min-h-[42px] rounded-xl border border-zinc-300 px-3 font-mono text-sm font-normal text-[#0B0B0D]"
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
                        className="min-h-[42px] rounded-xl border border-zinc-300 px-3 font-mono text-sm font-normal text-[#0B0B0D]"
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
                        className="min-h-[42px] rounded-xl border border-zinc-300 px-3 font-mono text-sm font-normal text-[#0B0B0D]"
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* About & Instructions */}
              <div className="space-y-3 border-t border-zinc-100 pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                  About &amp; Entry Instructions
                </h3>
                <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                  About this parking lot *
                  <textarea
                    required
                    rows={3}
                    value={editForm.description}
                    onChange={(e) =>
                      setEditForm({ ...editForm, description: e.target.value })
                    }
                    className="rounded-xl border border-zinc-300 px-3 py-2 text-sm font-normal text-[#0B0B0D]"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs font-bold text-zinc-600">
                  <span>
                    Entry &amp; Gate Instructions{" "}
                    <span className="font-normal text-zinc-400">(optional)</span>
                  </span>
                  <textarea
                    rows={2}
                    placeholder="Optional — e.g. Show your SanPark QR pass to the gate attendant on arrival."
                    value={editForm.instructions}
                    onChange={(e) =>
                      setEditForm({ ...editForm, instructions: e.target.value })
                    }
                    className="rounded-xl border border-zinc-300 px-3 py-2 text-sm font-normal text-[#0B0B0D]"
                  />
                </label>
              </div>

              {/* Amenities */}
              <div className="space-y-2 border-t border-zinc-100 pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                  Amenities
                </h3>
                <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-zinc-700">
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={editForm.isCovered}
                      onChange={(e) =>
                        setEditForm({ ...editForm, isCovered: e.target.checked })
                      }
                    />
                    Covered
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={editForm.supportsMotorcycle}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          supportsMotorcycle: e.target.checked,
                        })
                      }
                    />
                    Supports Motorcycles
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={editForm.hasCctv}
                      onChange={(e) =>
                        setEditForm({ ...editForm, hasCctv: e.target.checked })
                      }
                    />
                    24/7 CCTV
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={editForm.hasPwdAccess}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          hasPwdAccess: e.target.checked,
                        })
                      }
                    />
                    PWD Access
                  </label>
                </div>
              </div>

              </div>

              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-zinc-100 bg-zinc-50/70 px-6 py-3.5">
                <button
                  type="button"
                  disabled={busyId === editingLot.id}
                  onClick={() => {
                    setDeleteModalError(null);
                    setDeletingLot(editingLot);
                  }}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 text-sm font-bold text-rose-700 transition hover:border-rose-300 hover:bg-rose-100 disabled:opacity-60"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Delete Lot</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingLot(null)}
                    className="min-h-[44px] cursor-pointer rounded-full border border-zinc-300 bg-white px-5 text-sm font-bold text-zinc-700 hover:bg-zinc-50"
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
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Lot Confirmation Modal */}
      {deletingLot && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            const isDeletingBusy =
              busyId === `delete-${deletingLot.id}` ||
              busyId === `pause-${deletingLot.id}`;
            if (e.target === e.currentTarget && !isDeletingBusy) {
              setDeletingLot(null);
              setDeleteModalError(null);
            }
          }}
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                    deletingLot.activeBookingCount > 0
                      ? "bg-amber-50 text-amber-700"
                      : "bg-rose-50 text-rose-700"
                  }`}
                >
                  {deletingLot.activeBookingCount > 0 ? (
                    <AlertCircle className="h-5 w-5" />
                  ) : (
                    <Trash2 className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B0B0D]">
                    {deletingLot.activeBookingCount > 0
                      ? `Cannot Delete ${deletingLot.name} Yet`
                      : deletingLot.totalBookingCount > 0
                        ? `Archive ${deletingLot.name}?`
                        : `Permanently Delete ${deletingLot.name}?`}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                disabled={
                  busyId === `delete-${deletingLot.id}` ||
                  busyId === `pause-${deletingLot.id}`
                }
                onClick={() => {
                  setDeletingLot(null);
                  setDeleteModalError(null);
                }}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-zinc-200 text-zinc-500 hover:bg-zinc-100 disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {deleteModalError && (
              <div className="mt-4 flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-900">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" />
                <span>{deleteModalError}</span>
              </div>
            )}

            <div className="mt-4 text-sm leading-relaxed text-zinc-600">
              {deletingLot.activeBookingCount > 0 ? (
                <p>
                  This lot currently has{" "}
                  <span className="font-bold text-[#0B0B0D]">
                    {deletingLot.activeBookingCount} active or upcoming booking
                    {deletingLot.activeBookingCount === 1 ? "" : "s"}
                  </span>{" "}
                  (checked-in, confirmed, or pending hold). Please finish or
                  cancel them in the Gate tab before deleting.
                  {deletingLot.isActive
                    ? " You can pause the lot now to stop new bookings."
                    : ""}
                </p>
              ) : deletingLot.totalBookingCount > 0 ? (
                <p>
                  This lot has{" "}
                  <span className="font-bold text-[#0B0B0D]">
                    {deletingLot.totalBookingCount} past booking
                    {deletingLot.totalBookingCount === 1 ? "" : "s"}
                  </span>
                  , so it will be{" "}
                  <span className="font-bold text-[#0B0B0D]">archived</span>. It
                  will be permanently hidden from drivers and your listings,
                  while past booking records, receipts, and payout ledger
                  entries remain preserved. This cannot be undone.
                </p>
              ) : (
                <p>
                  This lot has no booking history, so deleting it will{" "}
                  <span className="font-bold text-[#0B0B0D]">
                    permanently remove
                  </span>{" "}
                  the listing and all uploaded photos. This cannot be undone.
                </p>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
              {deletingLot.activeBookingCount > 0 ? (
                <>
                  <button
                    type="button"
                    disabled={busyId === `pause-${deletingLot.id}`}
                    onClick={() => {
                      setDeletingLot(null);
                      setDeleteModalError(null);
                    }}
                    className="min-h-[42px] cursor-pointer rounded-full border border-zinc-300 px-4 text-sm font-bold text-zinc-700 hover:bg-zinc-50 disabled:opacity-60"
                  >
                    Close
                  </button>
                  <Link
                    href="/host?tab=gate"
                    onClick={() => {
                      setDeletingLot(null);
                      setEditingLot(null);
                      setDeleteModalError(null);
                    }}
                    className="inline-flex min-h-[42px] items-center rounded-full bg-[#0B0B0D] px-4 text-sm font-bold text-white hover:bg-zinc-800"
                  >
                    Open Gate Tab
                  </Link>
                  {deletingLot.isActive && (
                    <button
                      type="button"
                      disabled={busyId === `pause-${deletingLot.id}`}
                      onClick={handlePauseFromDeleteModal}
                      className="min-h-[42px] cursor-pointer rounded-full bg-[#FE181A] px-4 text-sm font-bold text-white hover:bg-[#D91012] disabled:opacity-60"
                    >
                      {busyId === `pause-${deletingLot.id}`
                        ? "Pausing..."
                        : "Pause Lot Instead"}
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={busyId === `delete-${deletingLot.id}`}
                    onClick={() => {
                      setDeletingLot(null);
                      setDeleteModalError(null);
                    }}
                    className="min-h-[42px] cursor-pointer rounded-full border border-zinc-300 px-4 text-sm font-bold text-zinc-700 hover:bg-zinc-50 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busyId === `delete-${deletingLot.id}`}
                    onClick={handleConfirmDeleteLot}
                    className="min-h-[42px] cursor-pointer rounded-full bg-[#FE181A] px-5 text-sm font-bold text-white hover:bg-[#D91012] disabled:opacity-60"
                  >
                    {busyId === `delete-${deletingLot.id}`
                      ? deletingLot.totalBookingCount > 0
                        ? "Archiving..."
                        : "Deleting..."
                      : deletingLot.totalBookingCount > 0
                        ? "Archive Lot"
                        : "Delete Permanently"}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <QrGateScannerModal
        isOpen={scannerOpen}
        onClose={handleCloseScanner}
        onBookingUpdated={async (msg) => {
          setFeedback(msg);
          await refreshOverview();
        }}
      />
      </div>
    </>
  );
}
