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
  FileText,
  Scale,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { formatPeso, formatTimeRange } from "@/lib/format";

interface AdminMetrics {
  totalGmv: number;
  totalPlatformCommission: number;
  pendingLotsCount: number;
  pendingKycCount: number;
  pendingPayoutsCount: number;
  activeLotsCount: number;
  totalCapacity: number;
  totalOccupied: number;
  commissionRatePercent: number;
}

interface AdminEstablishment {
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
  occupiedNow: number;
  availableNow: number;
  isActive: boolean;
  approvalStatus: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
  adminNote: string | null;
  upcomingConfirmedCount: number;
  host: {
    id: string;
    name: string;
    email: string;
    accountStatus: "ACTIVE" | "SUSPENDED";
  };
  totalBookingsCount: number;
}

interface AdminKycDriver {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  licenseNumber: string | null;
  orcrDocumentName: string | null;
  driversLicenseName: string | null;
  documentsSubmittedAt: string | null;
  kycStatus: "PENDING" | "VERIFIED" | "REJECTED";
  kycReviewedAt: string | null;
  kycRejectionReason: string | null;
  accountStatus: "ACTIVE" | "SUSPENDED";
  vehicles: {
    id: string;
    vehicleType: string;
    details: string;
    plateNumber: string;
    orcrDocumentName: string | null;
    isDefault: boolean;
  }[];
}

interface AdminBooking {
  id: string;
  referenceCode: string;
  plateNumber: string;
  vehicleType: string;
  startTime: string;
  endTime: string | null;
  hours: number;
  isOpenTime: boolean;
  totalAmount: number;
  commissionRatePercent: number;
  platformFeeAmount: number;
  hostNetAmount: number;
  cancelledByRole: string | null;
  disputeNote: string | null;
  status: string;
  user: {
    id: string;
    name: string;
    email: string;
    kycStatus: "PENDING" | "VERIFIED" | "REJECTED";
  };
  establishment: {
    id: string;
    name: string;
    area: string;
    host: { id: string; name: string; email: string };
  };
  payment: { status: string; method: string | null; amount: number } | null;
}

interface AdminPayout {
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
  host: {
    id: string;
    name: string;
    email: string;
    hostBalance: number;
  };
}

interface AdminUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: "DRIVER" | "HOST";
  accountStatus: "ACTIVE" | "SUSPENDED";
  kycStatus: "PENDING" | "VERIFIED" | "REJECTED";
  walletBalance: number;
  hostBalance: number;
  createdAt: string;
  _count: { bookings: number; establishments: number };
}

interface AdminDashboardProps {
  initialMetrics: AdminMetrics;
  initialEstablishments: AdminEstablishment[];
  initialKycDrivers: AdminKycDriver[];
  initialBookings: AdminBooking[];
  initialPayouts: AdminPayout[];
  initialUsers: AdminUser[];
}

export function AdminDashboardClient({
  initialMetrics,
  initialEstablishments,
  initialKycDrivers,
  initialBookings,
  initialPayouts,
  initialUsers,
}: AdminDashboardProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<
    "lots" | "kyc" | "disputes" | "payouts" | "users"
  >("lots");

  const [metrics, setMetrics] = useState<AdminMetrics>(initialMetrics);
  const [establishments, setEstablishments] = useState<AdminEstablishment[]>(
    initialEstablishments,
  );
  const [kycDrivers, setKycDrivers] =
    useState<AdminKycDriver[]>(initialKycDrivers);
  const [bookings, setBookings] = useState<AdminBooking[]>(initialBookings);
  const [payouts, setPayouts] = useState<AdminPayout[]>(initialPayouts);
  const [users, setUsers] = useState<AdminUser[]>(initialUsers);

  const [commissionInput, setCommissionInput] = useState(
    String(initialMetrics.commissionRatePercent),
  );
  const [bookingSearch, setBookingSearch] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Lot governance modal state
  const [lotActionTarget, setLotActionTarget] = useState<{
    lot: AdminEstablishment;
    status: "REJECTED" | "SUSPENDED";
  } | null>(null);
  const [lotActionNote, setLotActionNote] = useState("");
  const [lotCancelUpcoming, setLotCancelUpcoming] = useState(false);

  // KYC reject modal state
  const [kycRejectTarget, setKycRejectTarget] = useState<AdminKycDriver | null>(
    null,
  );
  const [kycRejectReason, setKycRejectReason] = useState("");

  // Dispute override modal state
  const [disputeTarget, setDisputeTarget] = useState<AdminBooking | null>(null);
  const [disputeAction, setDisputeAction] = useState<
    "FORCE_CANCEL" | "FORCE_COMPLETE"
  >("FORCE_CANCEL");
  const [disputeReason, setDisputeReason] = useState("");

  // Payout processing modal state
  const [payoutTarget, setPayoutTarget] = useState<{
    payout: AdminPayout;
    decision: "PAID" | "REJECTED";
  } | null>(null);
  const [payoutRef, setPayoutRef] = useState("");
  const [payoutNote, setPayoutNote] = useState("");

  // User suspend modal state
  const [suspendUserTarget, setSuspendUserTarget] = useState<AdminUser | null>(
    null,
  );
  const [suspendUserReason, setSuspendUserReason] = useState("");
  const [suspendCancelUpcoming, setSuspendCancelUpcoming] = useState(false);

  function clearAlerts() {
    setFeedback(null);
    setErrorMsg(null);
  }

  async function refreshOverview() {
    const res = await fetch("/api/admin/overview");
    if (!res.ok) return;
    const data = await res.json();
    if (data.metrics) {
      setMetrics(data.metrics);
      setCommissionInput(String(data.metrics.commissionRatePercent));
    }
    if (data.establishments) setEstablishments(data.establishments);
    if (data.kycDrivers) setKycDrivers(data.kycDrivers);
    if (data.bookings) setBookings(data.bookings);
    if (data.payoutRequests) setPayouts(data.payoutRequests);
    if (data.users) setUsers(data.users);
    router.refresh();
  }

  async function handleSaveCommission(e: React.FormEvent) {
    e.preventDefault();
    clearAlerts();
    setBusyId("commission");
    try {
      const res = await fetch("/api/admin/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commissionRatePercent: Number(commissionInput) }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not update commission rate.");
        return;
      }
      setFeedback(
        `Global platform commission updated to ${data.config.commissionRatePercent}% (applies to new bookings).`,
      );
      await refreshOverview();
    } finally {
      setBusyId(null);
    }
  }

  async function handleApproveLot(lot: AdminEstablishment) {
    clearAlerts();
    setBusyId(lot.id);
    try {
      const res = await fetch(`/api/admin/establishments/${lot.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approvalStatus: "APPROVED", adminNote: "" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not approve listing.");
        return;
      }
      setFeedback(`${lot.name} is now APPROVED.`);
      await refreshOverview();
    } finally {
      setBusyId(null);
    }
  }

  async function handleSubmitLotDecision(e: React.FormEvent) {
    e.preventDefault();
    if (!lotActionTarget) return;
    clearAlerts();
    setBusyId(lotActionTarget.lot.id);
    try {
      const res = await fetch(
        `/api/admin/establishments/${lotActionTarget.lot.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            approvalStatus: lotActionTarget.status,
            adminNote: lotActionNote.trim() || undefined,
            cancelUpcomingBookings:
              lotActionTarget.status === "SUSPENDED"
                ? lotCancelUpcoming
                : false,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not update establishment status.");
        return;
      }
      const extra =
        data.cancelledCount > 0
          ? ` Cancelled ${data.cancelledCount} upcoming booking(s) and refunded ${formatPeso(data.totalRefunded)} to drivers.`
          : "";
      setFeedback(
        `${lotActionTarget.lot.name} marked ${lotActionTarget.status}.${extra}`,
      );
      setLotActionTarget(null);
      setLotActionNote("");
      setLotCancelUpcoming(false);
      await refreshOverview();
    } finally {
      setBusyId(null);
    }
  }

  async function handleVerifyDriverKyc(driver: AdminKycDriver) {
    clearAlerts();
    setBusyId(driver.id);
    try {
      const res = await fetch(`/api/admin/users/${driver.id}/kyc`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kycStatus: "VERIFIED" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not verify driver.");
        return;
      }
      setFeedback(`${driver.name}'s driver KYC is now VERIFIED.`);
      await refreshOverview();
    } finally {
      setBusyId(null);
    }
  }

  async function handleRejectDriverKyc(e: React.FormEvent) {
    e.preventDefault();
    if (!kycRejectTarget) return;
    clearAlerts();
    setBusyId(kycRejectTarget.id);
    try {
      const res = await fetch(`/api/admin/users/${kycRejectTarget.id}/kyc`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kycStatus: "REJECTED",
          reason: kycRejectReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not reject driver KYC.");
        return;
      }
      setFeedback(
        `${kycRejectTarget.name}'s KYC rejected. New bookings are blocked until re-upload.`,
      );
      setKycRejectTarget(null);
      setKycRejectReason("");
      await refreshOverview();
    } finally {
      setBusyId(null);
    }
  }

  async function handleResolveDispute(e: React.FormEvent) {
    e.preventDefault();
    if (!disputeTarget) return;
    clearAlerts();
    setBusyId(disputeTarget.id);
    try {
      const res = await fetch(
        `/api/admin/bookings/${disputeTarget.id}/dispute`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: disputeAction,
            reason: disputeReason.trim(),
          }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not resolve dispute.");
        return;
      }
      setFeedback(
        disputeAction === "FORCE_CANCEL"
          ? `Force-cancelled ${disputeTarget.referenceCode}${data.refundedAmount > 0 ? ` and refunded ${formatPeso(data.refundedAmount)} to driver wallet.` : "."}`
          : `Force-completed ${disputeTarget.referenceCode} and settled prepaid base amount to host.`,
      );
      setDisputeTarget(null);
      setDisputeReason("");
      await refreshOverview();
    } finally {
      setBusyId(null);
    }
  }

  async function handleProcessPayout(e: React.FormEvent) {
    e.preventDefault();
    if (!payoutTarget) return;
    clearAlerts();
    setBusyId(payoutTarget.payout.id);
    try {
      const res = await fetch(`/api/admin/payouts/${payoutTarget.payout.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: payoutTarget.decision,
          adminReference:
            payoutTarget.decision === "PAID" ? payoutRef.trim() : undefined,
          adminNote: payoutNote.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not process payout request.");
        return;
      }
      setFeedback(
        payoutTarget.decision === "PAID"
          ? `Marked payout of ${formatPeso(payoutTarget.payout.amount)} to ${payoutTarget.payout.host.name} as PAID.`
          : `Rejected payout request and returned ${formatPeso(payoutTarget.payout.amount)} to ${payoutTarget.payout.host.name}'s balance.`,
      );
      setPayoutTarget(null);
      setPayoutRef("");
      setPayoutNote("");
      await refreshOverview();
    } finally {
      setBusyId(null);
    }
  }

  async function handleReactivateUser(user: AdminUser) {
    clearAlerts();
    setBusyId(user.id);
    try {
      const res = await fetch(`/api/admin/users/${user.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountStatus: "ACTIVE" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not reactivate account.");
        return;
      }
      setFeedback(`${user.name} (${user.role}) has been reactivated.`);
      await refreshOverview();
    } finally {
      setBusyId(null);
    }
  }

  async function handleSuspendUser(e: React.FormEvent) {
    e.preventDefault();
    if (!suspendUserTarget) return;
    clearAlerts();
    setBusyId(suspendUserTarget.id);
    try {
      const res = await fetch(
        `/api/admin/users/${suspendUserTarget.id}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            accountStatus: "SUSPENDED",
            cancelUpcomingBookings:
              suspendUserTarget.role === "HOST" ? suspendCancelUpcoming : false,
            reason: suspendUserReason.trim() || undefined,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not suspend account.");
        return;
      }
      const extra =
        data.cancelledCount > 0
          ? ` Cancelled ${data.cancelledCount} upcoming booking(s) and refunded ${formatPeso(data.totalRefunded)}.`
          : "";
      setFeedback(`Suspended ${suspendUserTarget.name}.${extra}`);
      setSuspendUserTarget(null);
      setSuspendUserReason("");
      setSuspendCancelUpcoming(false);
      await refreshOverview();
    } finally {
      setBusyId(null);
    }
  }

  const filteredBookings = bookings.filter((b) => {
    const q = bookingSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      b.referenceCode.toLowerCase().includes(q) ||
      b.plateNumber.toLowerCase().includes(q) ||
      b.user.name.toLowerCase().includes(q) ||
      b.establishment.name.toLowerCase().includes(q) ||
      b.establishment.host.name.toLowerCase().includes(q)
    );
  });

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    );
  });

  const pendingTotal =
    metrics.pendingLotsCount +
    metrics.pendingKycCount +
    metrics.pendingPayoutsCount;

  return (
    <div className="space-y-6">
      {/* Governance KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
            Total GMV (Paid)
          </p>
          <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums text-[#0B0B0D]">
            {formatPeso(metrics.totalGmv)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {metrics.activeLotsCount} active lots · {metrics.totalOccupied}/
            {metrics.totalCapacity} occupied
          </p>
        </div>

        <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
            Platform Commission
          </p>
          <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums text-emerald-700">
            {formatPeso(metrics.totalPlatformCommission)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Settled from completed bookings
          </p>
        </div>

        <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
            Pending Reviews
          </p>
          <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums text-[#FE181A]">
            {pendingTotal}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {metrics.pendingLotsCount} lots · {metrics.pendingKycCount} KYC ·{" "}
            {metrics.pendingPayoutsCount} payouts
          </p>
        </div>

        <form
          onSubmit={handleSaveCommission}
          className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm"
        >
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
            Global Commission %
          </p>
          <div className="mt-2 flex items-center gap-2">
            <input
              type="number"
              min={0}
              max={50}
              step={1}
              value={commissionInput}
              onChange={(e) => setCommissionInput(e.target.value)}
              aria-label="Global commission rate percentage"
              className="min-h-[42px] w-24 rounded-xl border border-zinc-300 bg-[#F5F5F7] px-3 font-mono text-lg font-extrabold text-[#0B0B0D] focus:border-[#FE181A] focus:bg-white focus:outline-none"
            />
            <span className="font-mono text-lg font-bold text-zinc-500">%</span>
            <button
              type="submit"
              disabled={busyId === "commission"}
              className="ml-auto min-h-[42px] cursor-pointer rounded-full bg-[#0B0B0D] px-4 text-xs font-bold text-white hover:bg-zinc-800 disabled:opacity-60"
            >
              {busyId === "commission" ? "Saving..." : "Save"}
            </button>
          </div>
          <p className="mt-1.5 text-[11px] text-zinc-500">
            Snapshotted on new bookings only (0–50%).
          </p>
        </form>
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

      {/* 5 Governance Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          {
            id: "lots" as const,
            label: "Lot Approvals",
            count: metrics.pendingLotsCount,
            icon: Building2,
          },
          {
            id: "kyc" as const,
            label: "Driver KYC",
            count: metrics.pendingKycCount,
            icon: ShieldCheck,
          },
          {
            id: "disputes" as const,
            label: "Bookings & Disputes",
            count: 0,
            icon: Scale,
          },
          {
            id: "payouts" as const,
            label: "Host Payouts",
            count: metrics.pendingPayoutsCount,
            icon: Banknote,
          },
          {
            id: "users" as const,
            label: "Users",
            count: 0,
            icon: Users,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-bold transition ${
                activeTab === tab.id
                  ? "bg-[#0B0B0D] text-white"
                  : "border border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300"
              }`}
            >
              <Icon className="h-4 w-4 text-[#FE181A]" />
              <span>{tab.label}</span>
              {tab.count > 0 && (
                <span className="rounded-full bg-[#FE181A] px-2 py-0.5 text-[10px] font-bold text-white">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Lot Approvals */}
      {activeTab === "lots" && (
        <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="font-display text-xl font-bold text-[#0B0B0D]">
            Parking Listing Approvals
          </h2>
          <p className="text-sm text-zinc-600">
            Approve, reject, or suspend host-owned parking listings. Operational pricing and slot updates are controlled directly by Hosts.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {establishments.map((lot) => (
              <div
                key={lot.id}
                className="flex flex-col gap-3 rounded-2xl border border-zinc-200 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#D91012]">
                        {lot.area}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                          lot.approvalStatus === "APPROVED"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : lot.approvalStatus === "PENDING"
                              ? "border-amber-200 bg-amber-50 text-amber-800"
                              : "border-rose-200 bg-rose-50 text-rose-700"
                        }`}
                      >
                        {lot.approvalStatus}
                      </span>
                      {!lot.isActive && (
                        <span className="rounded-full border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-[10px] font-bold text-zinc-600">
                          Host Paused
                        </span>
                      )}
                    </div>
                    <h3 className="mt-0.5 font-display text-base font-bold text-[#0B0B0D]">
                      {lot.name}
                    </h3>
                    <p className="text-xs text-zinc-500">{lot.address}</p>
                    <p className="mt-1 text-xs text-zinc-600">
                      Host: <span className="font-semibold">{lot.host.name}</span>{" "}
                      ({lot.host.email})
                      {lot.host.accountStatus === "SUSPENDED" && (
                        <span className="ml-1 font-bold text-rose-700">
                          [SUSPENDED]
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-zinc-500">
                      {formatPeso(lot.hourlyRate)}/hr · {lot.occupiedNow}/
                      {lot.totalSlots} occupied · {lot.upcomingConfirmedCount}{" "}
                      upcoming
                    </p>
                  </div>

                  <Link
                    href={`/parking/${lot.slug}`}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F5F5F7] px-3 py-1 text-xs font-bold text-zinc-700 hover:bg-zinc-200"
                  >
                    <span>View</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>

                {lot.adminNote && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    <span className="font-bold">Note:</span> {lot.adminNote}
                  </p>
                )}

                <div className="flex flex-wrap gap-2 border-t border-zinc-100 pt-3">
                  {lot.approvalStatus !== "APPROVED" && (
                    <button
                      type="button"
                      disabled={busyId === lot.id}
                      onClick={() => handleApproveLot(lot)}
                      className="cursor-pointer rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      Approve
                    </button>
                  )}
                  {lot.approvalStatus === "PENDING" && (
                    <button
                      type="button"
                      disabled={busyId === lot.id}
                      onClick={() => {
                        setLotActionTarget({ lot, status: "REJECTED" });
                        setLotActionNote("");
                        setLotCancelUpcoming(false);
                      }}
                      className="cursor-pointer rounded-full border border-rose-300 px-4 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                    >
                      Reject
                    </button>
                  )}
                  {lot.approvalStatus !== "SUSPENDED" && (
                    <button
                      type="button"
                      disabled={busyId === lot.id}
                      onClick={() => {
                        setLotActionTarget({ lot, status: "SUSPENDED" });
                        setLotActionNote("");
                        setLotCancelUpcoming(false);
                      }}
                      className="cursor-pointer rounded-full bg-[#0B0B0D] px-4 py-1.5 text-xs font-bold text-white hover:bg-zinc-800"
                    >
                      Suspend
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 2: Driver KYC */}
      {activeTab === "kyc" && (
        <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="font-display text-xl font-bold text-[#0B0B0D]">
            Driver KYC Verification
          </h2>
          <p className="text-sm text-zinc-600">
            Raw OR/CR and Driver&apos;s License documents are visible exclusively to SanPark Admin. Rejecting blocks new bookings until the driver re-uploads.
          </p>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-xs font-bold uppercase tracking-wider text-zinc-500">
                <tr>
                  <th className="py-3 pr-4">Driver</th>
                  <th className="py-3 pr-4">License &amp; Vehicles</th>
                  <th className="py-3 pr-4">Documents</th>
                  <th className="py-3 pr-4">KYC Status</th>
                  <th className="py-3">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {kycDrivers.map((d) => (
                  <tr key={d.id} className="align-top">
                    <td className="py-3.5 pr-4">
                      <p className="font-bold text-[#0B0B0D]">{d.name}</p>
                      <p className="text-xs text-zinc-500">{d.email}</p>
                      {d.phone && (
                        <p className="text-xs text-zinc-500">{d.phone}</p>
                      )}
                    </td>
                    <td className="py-3.5 pr-4">
                      <p className="font-mono text-xs font-semibold text-[#0B0B0D]">
                        Lic: {d.licenseNumber || "Not set"}
                      </p>
                      {d.vehicles.map((v) => (
                        <p
                          key={v.id}
                          className="mt-0.5 font-mono text-[11px] text-zinc-600"
                        >
                          {v.plateNumber} · {v.details}
                        </p>
                      ))}
                    </td>
                    <td className="py-3.5 pr-4">
                      <div className="flex flex-wrap gap-1.5">
                        {d.driversLicenseName && (
                          <a
                            href={`/api/users/${d.id}/documents/license`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-[#F5F5F7] px-3 py-1 text-xs font-bold text-[#D91012] hover:border-[#FE181A]"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            License
                          </a>
                        )}
                        {d.vehicles.some((v) => v.orcrDocumentName)
                          ? d.vehicles
                              .filter((v) => v.orcrDocumentName)
                              .map((v) => (
                                <a
                                  key={v.id}
                                  href={`/api/users/${d.id}/documents/orcr?vehicleId=${v.id}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-[#F5F5F7] px-3 py-1 text-xs font-bold text-[#D91012] hover:border-[#FE181A]"
                                >
                                  <FileText className="h-3.5 w-3.5" />
                                  OR/CR ({v.plateNumber})
                                </a>
                              ))
                          : d.orcrDocumentName && (
                              <a
                                href={`/api/users/${d.id}/documents/orcr`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-[#F5F5F7] px-3 py-1 text-xs font-bold text-[#D91012] hover:border-[#FE181A]"
                              >
                                <FileText className="h-3.5 w-3.5" />
                                OR/CR
                              </a>
                            )}
                        {!d.driversLicenseName &&
                          !d.orcrDocumentName &&
                          !d.vehicles.some((v) => v.orcrDocumentName) && (
                            <span className="text-xs text-zinc-400">
                              No docs uploaded
                            </span>
                          )}
                      </div>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                          d.kycStatus === "VERIFIED"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : d.kycStatus === "REJECTED"
                              ? "border-rose-200 bg-rose-50 text-rose-700"
                              : "border-amber-200 bg-amber-50 text-amber-800"
                        }`}
                      >
                        {d.kycStatus}
                      </span>
                      {d.kycRejectionReason && (
                        <p className="mt-1 max-w-xs text-[11px] text-rose-700">
                          {d.kycRejectionReason}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        {d.kycStatus !== "VERIFIED" && (
                          <button
                            type="button"
                            disabled={busyId === d.id}
                            onClick={() => handleVerifyDriverKyc(d)}
                            className="cursor-pointer rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                          >
                            Verify
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === d.id}
                          onClick={() => {
                            setKycRejectTarget(d);
                            setKycRejectReason(d.kycRejectionReason ?? "");
                          }}
                          className="cursor-pointer rounded-full border border-rose-300 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: Bookings & Disputes */}
      {activeTab === "disputes" && (
        <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0B0B0D]">
                Bookings &amp; Dispute Overrides
              </h2>
              <p className="text-sm text-zinc-600">
                Platform-wide read-only view. Routine gate check-ins belong to Hosts; use Resolve Dispute only for stuck or disputed bookings.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-zinc-400" />
              <input
                type="text"
                value={bookingSearch}
                onChange={(e) => setBookingSearch(e.target.value)}
                placeholder="Search code, plate, driver, host..."
                className="min-h-[44px] w-full rounded-2xl border border-zinc-300 bg-[#F5F5F7] pl-10 pr-3.5 text-sm text-[#0B0B0D] focus:border-[#FE181A] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-xs font-bold uppercase tracking-wider text-zinc-500">
                <tr>
                  <th className="py-3 pr-4">Code</th>
                  <th className="py-3 pr-4">Driver &amp; Plate</th>
                  <th className="py-3 pr-4">Lot &amp; Host</th>
                  <th className="py-3 pr-4">Schedule</th>
                  <th className="py-3 pr-4">Amount / Fee</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3">Dispute</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filteredBookings.map((b) => (
                  <tr key={b.id} className="align-top">
                    <td className="py-3.5 pr-4 font-mono font-bold text-[#0B0B0D]">
                      {b.referenceCode}
                    </td>
                    <td className="py-3.5 pr-4">
                      <p className="font-bold text-[#0B0B0D]">{b.user.name}</p>
                      <p className="font-mono text-xs text-zinc-500">
                        {b.vehicleType} · {b.plateNumber}
                      </p>
                    </td>
                    <td className="py-3.5 pr-4">
                      <p className="font-semibold text-[#0B0B0D]">
                        {b.establishment.name}
                      </p>
                      <p className="text-xs text-zinc-500">
                        Host: {b.establishment.host.name}
                      </p>
                    </td>
                    <td className="py-3.5 pr-4 text-xs text-zinc-600">
                      {formatTimeRange(b.startTime, b.endTime)}
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-xs tabular-nums">
                      <p className="font-bold text-[#0B0B0D]">
                        {formatPeso(b.totalAmount)}
                      </p>
                      <p className="text-zinc-500">
                        Fee: {formatPeso(b.platformFeeAmount)} (
                        {b.commissionRatePercent}%)
                      </p>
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
                      {b.disputeNote && (
                        <p className="mt-1 max-w-[180px] text-[11px] text-zinc-500">
                          {b.disputeNote}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5">
                      {(b.status === "CONFIRMED" ||
                        b.status === "CHECKED_IN") && (
                        <button
                          type="button"
                          onClick={() => {
                            setDisputeTarget(b);
                            setDisputeAction("FORCE_CANCEL");
                            setDisputeReason("");
                          }}
                          className="cursor-pointer rounded-full bg-[#0B0B0D] px-3 py-1.5 text-xs font-bold text-white hover:bg-zinc-800"
                        >
                          Resolve Dispute
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 4: Host Payouts */}
      {activeTab === "payouts" && (
        <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="font-display text-xl font-bold text-[#0B0B0D]">
            Host Payout Requests
          </h2>
          <p className="text-sm text-zinc-600">
            Verify off-platform transfers before marking a payout PAID. Rejecting returns the locked amount back to the host&apos;s balance.
          </p>

          {payouts.length === 0 ? (
            <p className="mt-5 rounded-2xl border border-dashed border-zinc-200 bg-[#F5F5F7] py-10 text-center text-sm text-zinc-500">
              No host payout requests yet.
            </p>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-200 text-xs font-bold uppercase tracking-wider text-zinc-500">
                  <tr>
                    <th className="py-3 pr-4">Host</th>
                    <th className="py-3 pr-4">Destination</th>
                    <th className="py-3 pr-4">Amount</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3">Action / Ref</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {payouts.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3.5 pr-4">
                        <p className="font-bold text-[#0B0B0D]">
                          {p.host.name}
                        </p>
                        <p className="text-xs text-zinc-500">{p.host.email}</p>
                      </td>
                      <td className="py-3.5 pr-4">
                        <p className="font-semibold text-[#0B0B0D]">
                          {p.method} · {p.accountName}
                        </p>
                        <p className="font-mono text-xs text-zinc-500">
                          {p.accountNumber}
                        </p>
                      </td>
                      <td className="py-3.5 pr-4 font-mono font-bold tabular-nums">
                        {formatPeso(p.amount)}
                      </td>
                      <td className="py-3.5 pr-4">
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
                      <td className="py-3.5">
                        {p.status === "PENDING" ? (
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setPayoutTarget({ payout: p, decision: "PAID" });
                                setPayoutRef("");
                                setPayoutNote("");
                              }}
                              className="cursor-pointer rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                            >
                              Mark Paid
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPayoutTarget({
                                  payout: p,
                                  decision: "REJECTED",
                                });
                                setPayoutRef("");
                                setPayoutNote("");
                              }}
                              className="cursor-pointer rounded-full border border-rose-300 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-zinc-600">
                            {p.adminReference || p.adminNote || "Processed"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 5: Users */}
      {activeTab === "users" && (
        <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0B0B0D]">
                Driver &amp; Host Accounts
              </h2>
              <p className="text-sm text-zinc-600">
                Suspend or reactivate driver and host accounts. Admin accounts are managed exclusively via database/seed.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-zinc-400" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name, email, role..."
                className="min-h-[44px] w-full rounded-2xl border border-zinc-300 bg-[#F5F5F7] pl-10 pr-3.5 text-sm text-[#0B0B0D] focus:border-[#FE181A] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-xs font-bold uppercase tracking-wider text-zinc-500">
                <tr>
                  <th className="py-3 pr-4">User</th>
                  <th className="py-3 pr-4">Role</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 pr-4">Balance / Activity</th>
                  <th className="py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3.5 pr-4">
                      <p className="font-bold text-[#0B0B0D]">{u.name}</p>
                      <p className="text-xs text-zinc-500">{u.email}</p>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className="rounded-full bg-[#F5F5F7] px-2.5 py-0.5 text-xs font-bold text-[#0B0B0D]">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                          u.accountStatus === "ACTIVE"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-rose-200 bg-rose-50 text-rose-700"
                        }`}
                      >
                        {u.accountStatus}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-xs text-zinc-600">
                      {u.role === "HOST"
                        ? `${formatPeso(u.hostBalance)} payout · ${u._count.establishments} lots`
                        : `${formatPeso(u.walletBalance)} wallet · ${u._count.bookings} bookings`}
                    </td>
                    <td className="py-3.5">
                      {u.accountStatus === "ACTIVE" ? (
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => {
                            setSuspendUserTarget(u);
                            setSuspendUserReason("");
                            setSuspendCancelUpcoming(false);
                          }}
                          className="cursor-pointer rounded-full border border-rose-300 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                        >
                          Suspend
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => handleReactivateUser(u)}
                          className="cursor-pointer rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          Reactivate
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Modal: Lot Reject / Suspend */}
      {lotActionTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmitLotDecision}
            className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <h3 className="font-display text-lg font-bold text-[#0B0B0D]">
                {lotActionTarget.status === "REJECTED"
                  ? "Reject Listing"
                  : "Suspend Listing"}
              </h3>
              <button
                type="button"
                onClick={() => setLotActionTarget(null)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-zinc-200 text-zinc-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm text-zinc-600">
              Target: <span className="font-bold">{lotActionTarget.lot.name}</span>
            </p>
            <textarea
              required={lotActionTarget.status === "REJECTED"}
              rows={3}
              value={lotActionNote}
              onChange={(e) => setLotActionNote(e.target.value)}
              placeholder="Admin note visible to host..."
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm focus:border-[#FE181A] focus:outline-none"
            />
            {lotActionTarget.status === "SUSPENDED" &&
              lotActionTarget.lot.upcomingConfirmedCount > 0 && (
                <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <input
                    type="checkbox"
                    checked={lotCancelUpcoming}
                    onChange={(e) => setLotCancelUpcoming(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    Also cancel &amp; wallet-refund all{" "}
                    <strong>{lotActionTarget.lot.upcomingConfirmedCount}</strong>{" "}
                    upcoming confirmed booking(s)
                  </span>
                </label>
              )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLotActionTarget(null)}
                className="min-h-[42px] cursor-pointer rounded-full border border-zinc-300 px-4 text-sm font-bold text-zinc-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === lotActionTarget.lot.id}
                className="min-h-[42px] cursor-pointer rounded-full bg-[#FE181A] px-5 text-sm font-bold text-white hover:bg-[#D91012]"
              >
                Confirm {lotActionTarget.status}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Reject KYC */}
      {kycRejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleRejectDriverKyc}
            className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-2xl"
          >
            <h3 className="font-display text-lg font-bold text-[#0B0B0D]">
              Reject Driver KYC — {kycRejectTarget.name}
            </h3>
            <p className="text-xs text-zinc-600">
              Drivers marked REJECTED cannot create new bookings until they re-upload valid documents.
            </p>
            <textarea
              required
              minLength={3}
              rows={3}
              value={kycRejectReason}
              onChange={(e) => setKycRejectReason(e.target.value)}
              placeholder="e.g. Blurry OR/CR image or expired license"
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm focus:border-[#FE181A] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setKycRejectTarget(null)}
                className="min-h-[42px] cursor-pointer rounded-full border border-zinc-300 px-4 text-sm font-bold text-zinc-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === kycRejectTarget.id}
                className="min-h-[42px] cursor-pointer rounded-full bg-[#FE181A] px-5 text-sm font-bold text-white hover:bg-[#D91012]"
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Resolve Dispute */}
      {disputeTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleResolveDispute}
            className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-2xl"
          >
            <h3 className="font-display text-lg font-bold text-[#0B0B0D]">
              Resolve Dispute — {disputeTarget.referenceCode}
            </h3>
            <p className="text-xs text-zinc-600">
              {disputeTarget.establishment.name} · {disputeTarget.plateNumber} ·{" "}
              {disputeTarget.status}
            </p>
            <div className="space-y-2 text-sm">
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 p-3">
                <input
                  type="radio"
                  name="disputeAction"
                  checked={disputeAction === "FORCE_CANCEL"}
                  onChange={() => setDisputeAction("FORCE_CANCEL")}
                />
                <span>
                  <strong>Force-Cancel &amp; Refund</strong> (100% back to driver wallet)
                </span>
              </label>
              {disputeTarget.status === "CHECKED_IN" && (
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 p-3">
                  <input
                    type="radio"
                    name="disputeAction"
                    checked={disputeAction === "FORCE_COMPLETE"}
                    onChange={() => setDisputeAction("FORCE_COMPLETE")}
                  />
                  <span>
                    <strong>Force-Complete</strong> (close at prepaid base/deposit, settle to host)
                  </span>
                </label>
              )}
            </div>
            <textarea
              required
              minLength={5}
              rows={3}
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              placeholder="Audit reason (min 5 characters)..."
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm focus:border-[#FE181A] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDisputeTarget(null)}
                className="min-h-[42px] cursor-pointer rounded-full border border-zinc-300 px-4 text-sm font-bold text-zinc-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === disputeTarget.id}
                className="min-h-[42px] cursor-pointer rounded-full bg-[#FE181A] px-5 text-sm font-bold text-white hover:bg-[#D91012]"
              >
                Apply Resolution
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Process Payout */}
      {payoutTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleProcessPayout}
            className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-2xl"
          >
            <h3 className="font-display text-lg font-bold text-[#0B0B0D]">
              {payoutTarget.decision === "PAID"
                ? "Mark Payout Paid"
                : "Reject Payout Request"}
            </h3>
            <p className="text-sm text-zinc-600">
              {formatPeso(payoutTarget.payout.amount)} to{" "}
              <strong>{payoutTarget.payout.host.name}</strong> via{" "}
              {payoutTarget.payout.method} ({payoutTarget.payout.accountNumber})
            </p>
            {payoutTarget.decision === "PAID" && (
              <input
                required
                value={payoutRef}
                onChange={(e) => setPayoutRef(e.target.value)}
                placeholder="Transfer reference code (e.g. GCASH-991823)"
                className="min-h-[44px] w-full rounded-xl border border-zinc-300 px-3 font-mono text-sm focus:border-[#FE181A] focus:outline-none"
              />
            )}
            <textarea
              rows={2}
              value={payoutNote}
              onChange={(e) => setPayoutNote(e.target.value)}
              placeholder="Optional note to host..."
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm focus:border-[#FE181A] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayoutTarget(null)}
                className="min-h-[42px] cursor-pointer rounded-full border border-zinc-300 px-4 text-sm font-bold text-zinc-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === payoutTarget.payout.id}
                className={`min-h-[42px] cursor-pointer rounded-full px-5 text-sm font-bold text-white ${
                  payoutTarget.decision === "PAID"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-[#FE181A] hover:bg-[#D91012]"
                }`}
              >
                Confirm {payoutTarget.decision}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Suspend User */}
      {suspendUserTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSuspendUser}
            className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-2xl"
          >
            <h3 className="font-display text-lg font-bold text-[#0B0B0D]">
              Suspend {suspendUserTarget.role} — {suspendUserTarget.name}
            </h3>
            <p className="text-xs text-zinc-600">
              This user will immediately be signed out and blocked from logging in until reactivated.
            </p>
            <textarea
              rows={2}
              value={suspendUserReason}
              onChange={(e) => setSuspendUserReason(e.target.value)}
              placeholder="Optional reason..."
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm focus:border-[#FE181A] focus:outline-none"
            />
            {suspendUserTarget.role === "HOST" && (
              <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <input
                  type="checkbox"
                  checked={suspendCancelUpcoming}
                  onChange={(e) => setSuspendCancelUpcoming(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  Also cancel &amp; wallet-refund all upcoming confirmed bookings across this host&apos;s lots
                </span>
              </label>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSuspendUserTarget(null)}
                className="min-h-[42px] cursor-pointer rounded-full border border-zinc-300 px-4 text-sm font-bold text-zinc-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === suspendUserTarget.id}
                className="min-h-[42px] cursor-pointer rounded-full bg-[#FE181A] px-5 text-sm font-bold text-white hover:bg-[#D91012]"
              >
                Suspend Account
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
