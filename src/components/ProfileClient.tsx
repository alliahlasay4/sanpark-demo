"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  ExternalLink,
  FileText,
  IdCard,
  Phone,
  Plus,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import { getVehicleMakes, getVehicleModels } from "@/lib/vehicles";

export interface ProfileVehicle {
  id: string;
  vehicleType: "CAR" | "MOTORCYCLE";
  details: string;
  plateNumber: string;
  orcrDocumentName: string | null;
  isDefault: boolean;
}

interface ProfileClientProps {
  user: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    licenseNumber: string | null;
    orcrDocumentName: string | null;
    driversLicenseName: string | null;
    kycStatus: "PENDING" | "VERIFIED" | "REJECTED";
    kycRejectionReason: string | null;
  };
  initialVehicles: ProfileVehicle[];
}

export function ProfileClient({ user, initialVehicles }: ProfileClientProps) {
  const router = useRouter();

  // Profile form state
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Driver credentials state
  const [licenseNumber, setLicenseNumber] = useState(user.licenseNumber ?? "");
  const [licenseDocName, setLicenseDocName] = useState(user.driversLicenseName);
  const [licenseFile, setLicenseFile] = useState<File | null>(null);
  const [kycStatus, setKycStatus] = useState(user.kycStatus);
  const [kycRejectionReason, setKycRejectionReason] = useState(
    user.kycRejectionReason,
  );
  const [savingCredentials, setSavingCredentials] = useState(false);
  const [credentialsMessage, setCredentialsMessage] = useState<string | null>(
    null,
  );
  const [credentialsError, setCredentialsError] = useState<string | null>(null);

  // Vehicles state
  const [vehicles, setVehicles] = useState<ProfileVehicle[]>(initialVehicles);
  const [vehicleType, setVehicleType] = useState<"CAR" | "MOTORCYCLE">("CAR");
  const [vehicleMake, setVehicleMake] = useState("");
  const [vehicleModel, setVehicleModel] = useState("");
  const [customVehicleDetails, setCustomVehicleDetails] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [vehicleOrcrFile, setVehicleOrcrFile] = useState<File | null>(null);
  const [setAsDefault, setSetAsDefault] = useState(false);
  const [addingVehicle, setAddingVehicle] = useState(false);
  const [busyVehicleId, setBusyVehicleId] = useState<string | null>(null);
  const [vehicleMessage, setVehicleMessage] = useState<string | null>(null);
  const [vehicleError, setVehicleError] = useState<string | null>(null);
  const [showAddVehicleForm, setShowAddVehicleForm] = useState(false);

  const availableMakes = useMemo(
    () => getVehicleMakes(vehicleType),
    [vehicleType],
  );
  const availableModels = useMemo(() => {
    if (!vehicleMake || vehicleMake === "OTHER") return [];
    return getVehicleModels(vehicleType, vehicleMake);
  }, [vehicleType, vehicleMake]);

  const resolvedDetails = useMemo(() => {
    if (vehicleMake === "OTHER") return customVehicleDetails.trim();
    if (!vehicleMake) return "";
    if (vehicleModel === "OTHER") {
      const custom = customVehicleDetails.trim();
      return custom ? `${vehicleMake} ${custom}` : "";
    }
    if (!vehicleModel) return "";
    return `${vehicleMake} ${vehicleModel}`;
  }, [vehicleMake, vehicleModel, customVehicleDetails]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileError(null);
    setProfileMessage(null);
    setSavingProfile(true);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), phone: phone.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileError(data.error || "Could not update profile.");
        return;
      }
      setProfileMessage("Profile updated.");
      router.refresh();
    } catch {
      setProfileError("Network error while updating profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveCredentials(e: React.FormEvent) {
    e.preventDefault();
    setCredentialsError(null);
    setCredentialsMessage(null);
    setSavingCredentials(true);

    try {
      const formData = new FormData();
      formData.append("licenseNumber", licenseNumber.trim());
      if (licenseFile) formData.append("driversLicense", licenseFile);

      const res = await fetch("/api/profile/credentials", {
        method: "PATCH",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setCredentialsError(data.error || "Could not update credentials.");
        return;
      }

      setLicenseNumber(data.licenseNumber ?? "");
      setLicenseDocName(data.driversLicenseName ?? null);
      if (data.kycStatus) {
        setKycStatus(data.kycStatus);
        setKycRejectionReason(data.kycRejectionReason ?? null);
      }
      setLicenseFile(null);
      setCredentialsMessage("Driver credentials updated.");
      router.refresh();
    } catch {
      setCredentialsError("Network error while updating credentials.");
    } finally {
      setSavingCredentials(false);
    }
  }

  async function handleAddVehicle(e: React.FormEvent) {
    e.preventDefault();
    setVehicleError(null);
    setVehicleMessage(null);

    if (!resolvedDetails) {
      setVehicleError("Please select or enter your vehicle make and model.");
      return;
    }

    if (!vehicleOrcrFile) {
      setVehicleError("Please upload the OR/CR document for this vehicle.");
      return;
    }

    setAddingVehicle(true);
    try {
      const formData = new FormData();
      formData.append("vehicleType", vehicleType);
      formData.append("details", resolvedDetails);
      formData.append("plateNumber", plateNumber.trim());
      formData.append("setAsDefault", String(setAsDefault));
      formData.append("orcrDocument", vehicleOrcrFile);

      const res = await fetch("/api/profile/vehicles", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setVehicleError(data.error || "Could not add vehicle.");
        return;
      }

      const added = data.vehicle as ProfileVehicle;
      setVehicles((prev) => {
        const updated = added.isDefault
          ? prev.map((v) => ({ ...v, isDefault: false }))
          : prev;
        return added.isDefault ? [added, ...updated] : [...updated, added];
      });
      setVehicleMake("");
      setVehicleModel("");
      setCustomVehicleDetails("");
      setPlateNumber("");
      setVehicleOrcrFile(null);
      setSetAsDefault(false);
      setVehicleMessage(`Added ${added.details} (${added.plateNumber}).`);
      setShowAddVehicleForm(false);
      router.refresh();
    } catch {
      setVehicleError("Network error while adding vehicle.");
    } finally {
      setAddingVehicle(false);
    }
  }

  async function handleUploadVehicleOrcr(id: string, file: File) {
    setVehicleError(null);
    setVehicleMessage(null);
    setBusyVehicleId(id);
    try {
      const formData = new FormData();
      formData.append("orcrDocument", file);

      const res = await fetch(`/api/profile/vehicles/${id}`, {
        method: "PATCH",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setVehicleError(data.error || "Could not upload OR/CR document.");
        return;
      }
      const updated = data.vehicle as ProfileVehicle;
      setVehicles((prev) =>
        prev.map((v) => (v.id === id ? { ...v, orcrDocumentName: updated.orcrDocumentName } : v)),
      );
      setVehicleMessage(`Updated OR/CR for ${updated.details} (${updated.plateNumber}).`);
      router.refresh();
    } catch {
      setVehicleError("Network error while uploading OR/CR document.");
    } finally {
      setBusyVehicleId(null);
    }
  }

  async function handleSetDefault(id: string) {
    setVehicleError(null);
    setVehicleMessage(null);
    setBusyVehicleId(id);

    try {
      const res = await fetch(`/api/profile/vehicles/${id}`, {
        method: "PATCH",
      });
      const data = await res.json();
      if (!res.ok) {
        setVehicleError(data.error || "Could not update default vehicle.");
        return;
      }
      setVehicles((prev) =>
        prev
          .map((v) => ({ ...v, isDefault: v.id === id }))
          .sort((a, b) => Number(b.isDefault) - Number(a.isDefault)),
      );
      setVehicleMessage("Default vehicle updated for 2-tap bookings.");
      router.refresh();
    } catch {
      setVehicleError("Network error while updating default vehicle.");
    } finally {
      setBusyVehicleId(null);
    }
  }

  async function handleDeleteVehicle(id: string) {
    setVehicleError(null);
    setVehicleMessage(null);
    setBusyVehicleId(id);

    try {
      const res = await fetch(`/api/profile/vehicles/${id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setVehicleError(data.error || "Could not remove vehicle.");
        return;
      }
      // Refresh list from server so any promoted default stays accurate
      const listRes = await fetch("/api/profile/vehicles");
      if (listRes.ok) {
        const listData = await listRes.json();
        setVehicles(listData.vehicles);
      } else {
        setVehicles((prev) => prev.filter((v) => v.id !== id));
      }
      setVehicleMessage("Vehicle removed.");
      router.refresh();
    } catch {
      setVehicleError("Network error while removing vehicle.");
    } finally {
      setBusyVehicleId(null);
    }
  }

  const hasCompleteCredentials = Boolean(
    licenseNumber.trim() &&
      licenseDocName &&
      vehicles.length > 0 &&
      vehicles.every((v) => Boolean(v.orcrDocumentName || user.orcrDocumentName)),
  );

  const kycBadgeLabel =
    kycStatus === "VERIFIED"
      ? "KYC Verified"
      : kycStatus === "REJECTED"
        ? "KYC Rejected"
        : hasCompleteCredentials
          ? "Pending Review"
          : "Credentials Incomplete";

  const kycBadgeStyle =
    kycStatus === "VERIFIED"
      ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30"
      : kycStatus === "REJECTED"
        ? "bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/40"
        : "bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/30";

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0B0B0D]">
          Profile &amp; Vehicles
        </h1>
      </div>

      {/* Driver Summary Banner */}
      <div className="mt-6 flex items-center gap-4 rounded-3xl bg-[#0B0B0D] p-6 text-white shadow-lg">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#FE181A] font-display text-2xl font-extrabold text-white shadow-[0_6px_18px_rgba(254,24,26,0.4)]">
          {name.trim().slice(0, 1).toUpperCase() || "D"}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate font-display text-xl font-extrabold text-white">
              {name.trim() || user.name}
            </p>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${kycBadgeStyle}`}
            >
              <ShieldCheck className="h-3 w-3" />
              {kycBadgeLabel}
            </span>
          </div>
          <p className="mt-0.5 truncate text-sm text-zinc-400">
            {user.email}
          </p>
        </div>
      </div>

      {kycStatus === "REJECTED" && (
        <div className="mt-4 flex items-start gap-3 rounded-2xl border border-rose-300 bg-rose-50 px-5 py-4 text-sm text-rose-900">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
          <div>
            <p className="font-bold">Driver verification rejected — new bookings paused</p>
            <p className="mt-0.5 text-rose-800">
              {kycRejectionReason
                ? `Reason: ${kycRejectionReason}. `
                : ""}
              Re-upload a clear copy of your valid Driver&apos;s License or OR/CR below to submit for re-review.
            </p>
          </div>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Driver Profile & Verified Docs */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF1F1] text-[#FE181A]">
                <User className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#0B0B0D]">
                  Personal Details
                </h2>
              </div>
            </div>
            <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Full name
                </span>
                <div className="flex min-h-[48px] items-center gap-2.5 rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3.5 focus-within:border-[#FE181A] focus-within:bg-white">
                  <User className="h-4 w-4 shrink-0 text-zinc-400" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    minLength={2}
                    className="w-full bg-transparent text-sm font-medium text-[#0B0B0D] focus:outline-none"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Mobile number
                </span>
                <div className="flex min-h-[48px] items-center gap-2.5 rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3.5 focus-within:border-[#FE181A] focus-within:bg-white">
                  <Phone className="h-4 w-4 shrink-0 text-zinc-400" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0917 000 0000"
                    className="w-full bg-transparent text-sm text-[#0B0B0D] placeholder:text-zinc-400 focus:outline-none"
                  />
                </div>
              </label>

              {profileError && (
                <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{profileError}</span>
                </div>
              )}

              {profileMessage && (
                <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{profileMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center rounded-full bg-[#FE181A] px-5 py-2 text-sm font-bold text-white shadow-[0_6px_18px_rgba(254,24,26,0.28)] transition hover:bg-[#D91012] disabled:opacity-60"
              >
                {savingProfile ? "Saving..." : "Save Profile"}
              </button>
            </form>
          </section>

          <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF1F1] text-[#FE181A]">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#0B0B0D]">
                  Driver Credentials
                </h2>
                <p className="text-xs text-zinc-500">
                  LTO license number &amp; document (JPG, PNG, WebP, PDF · 5 MB max)
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveCredentials} className="mt-4 space-y-3.5 text-sm">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Driver&apos;s License No.
                </span>
                <div className="flex min-h-[46px] items-center gap-2.5 rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3.5 focus-within:border-[#FE181A] focus-within:bg-white">
                  <IdCard className="h-4 w-4 shrink-0 text-zinc-400" />
                  <input
                    type="text"
                    value={licenseNumber}
                    onChange={(e) =>
                      setLicenseNumber(e.target.value.toUpperCase())
                    }
                    required
                    maxLength={20}
                    placeholder="N01-23-456789"
                    className="w-full bg-transparent font-mono text-sm font-bold uppercase text-[#0B0B0D] placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-zinc-400 focus:outline-none"
                  />
                </div>
              </label>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Driver&apos;s License
                  </span>
                  {licenseDocName && (
                    <a
                      href={`/api/users/${user.id}/documents/license`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#D91012] hover:underline"
                    >
                      <span>View current</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                <label className="flex cursor-pointer items-center justify-between gap-2 rounded-2xl border border-dashed border-zinc-300 bg-[#F5F5F7] px-3.5 py-2.5 text-xs transition hover:border-[#FE181A] hover:bg-white">
                  <span className="flex min-w-0 items-center gap-2 font-semibold text-[#0B0B0D]">
                    <FileText className="h-4 w-4 shrink-0 text-[#FE181A]" />
                    <span className="truncate">
                      {licenseFile
                        ? licenseFile.name
                        : licenseDocName
                          ? licenseDocName
                          : "Upload Driver's License"}
                    </span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 font-bold text-zinc-700 shadow-xs">
                    <Upload className="h-3 w-3" />
                    {licenseDocName ? "Replace" : "Upload"}
                  </span>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                    className="sr-only"
                    onChange={(e) => {
                      setLicenseFile(e.target.files?.[0] ?? null);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>

              {credentialsError && (
                <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{credentialsError}</span>
                </div>
              )}

              {credentialsMessage && (
                <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{credentialsMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={savingCredentials}
                className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center rounded-full bg-[#0B0B0D] px-5 py-2 text-sm font-bold text-white transition hover:bg-zinc-800 disabled:opacity-60"
              >
                {savingCredentials ? "Saving..." : "Save Credentials"}
              </button>
            </form>
          </section>
        </div>

        {/* Right Column: Garage / Vehicles */}
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0B0B0D]">
                  My Vehicles
                </h2>
                <p className="text-xs text-zinc-500">
                  Your default vehicle auto-fills when booking a parking slot.
                </p>
              </div>
              <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-bold text-zinc-700">
                {vehicles.length} {vehicles.length === 1 ? "vehicle" : "vehicles"}
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {vehicles.map((v) => (
                <div
                  key={v.id}
                  className={`flex flex-col gap-3 rounded-2xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                    v.isDefault
                      ? "border-[#FE181A]/50 bg-[#FFF1F1]/40"
                      : "border-zinc-200 bg-[#F5F5F7]/60"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={
                        v.vehicleType === "MOTORCYCLE"
                          ? "/images/vehicle-motorcycle.webp"
                          : "/images/vehicle-car.webp"
                      }
                      alt={v.vehicleType}
                      className="h-11 w-11 shrink-0 rounded-xl bg-white p-1 object-contain border border-zinc-200"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-[#0B0B0D]">
                          {v.details}
                        </p>
                        {v.isDefault && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FE181A] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                            <Star className="h-2.5 w-2.5 fill-current" />
                            Default
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-xs font-bold text-zinc-600">
                        {v.vehicleType} · {v.plateNumber}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                        {v.orcrDocumentName ? (
                          <a
                            href={`/api/users/${user.id}/documents/orcr?vehicleId=${v.id}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-bold text-[#D91012] hover:underline"
                          >
                            <FileText className="h-3 w-3" />
                            <span className="max-w-[160px] truncate">
                              OR/CR: {v.orcrDocumentName}
                            </span>
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        ) : (
                          <span className="font-semibold text-amber-700">
                            OR/CR not uploaded
                          </span>
                        )}
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-zinc-200 bg-white px-2 py-0.5 font-semibold text-zinc-700 transition hover:border-[#FE181A] hover:text-[#D91012]">
                          <Upload className="h-2.5 w-2.5" />
                          <span>{v.orcrDocumentName ? "Replace" : "Upload OR/CR"}</span>
                          <input
                            type="file"
                            accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                            className="sr-only"
                            disabled={busyVehicleId === v.id}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                handleUploadVehicleOrcr(v.id, file);
                              }
                              e.target.value = "";
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    {!v.isDefault && (
                      <button
                        type="button"
                        disabled={busyVehicleId === v.id}
                        onClick={() => handleSetDefault(v.id)}
                        className="cursor-pointer rounded-full border border-zinc-300 bg-white px-3 py-1.5 text-xs font-bold text-[#0B0B0D] transition hover:border-[#FE181A] hover:text-[#D91012] disabled:opacity-50"
                      >
                        Set Default
                      </button>
                    )}
                    {vehicles.length > 1 && (
                      <button
                        type="button"
                        disabled={busyVehicleId === v.id}
                        onClick={() => handleDeleteVehicle(v.id)}
                        aria-label={`Remove ${v.details}`}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-500 transition hover:border-rose-300 hover:text-rose-700 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {vehicleError && (
              <div className="mt-4 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{vehicleError}</span>
              </div>
            )}

            {vehicleMessage && (
              <div className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{vehicleMessage}</span>
              </div>
            )}

            {/* Add Another Vehicle Toggle / Form */}
            {!showAddVehicleForm ? (
              <div className="mt-5 border-t border-zinc-100 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setVehicleError(null);
                    setShowAddVehicleForm(true);
                  }}
                  className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-zinc-300 bg-[#F5F5F7]/70 px-4 py-2.5 text-sm font-bold text-[#0B0B0D] transition hover:border-[#FE181A] hover:bg-[#FFF1F1]/40 hover:text-[#D91012]"
                >
                  <Plus className="h-4 w-4 text-[#FE181A]" />
                  <span>Add Vehicle</span>
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleAddVehicle}
                className="mt-6 space-y-4 border-t border-zinc-100 pt-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-extrabold uppercase tracking-widest text-zinc-400">
                    Add Another Vehicle
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setVehicleError(null);
                      setShowAddVehicleForm(false);
                    }}
                    aria-label="Close add vehicle form"
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-500 transition hover:border-zinc-300 hover:text-[#0B0B0D]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setVehicleType("CAR");
                    setVehicleMake("");
                    setVehicleModel("");
                    setCustomVehicleDetails("");
                  }}
                  aria-pressed={vehicleType === "CAR"}
                  className={`relative flex cursor-pointer items-center gap-2.5 rounded-2xl border-2 px-3 py-2.5 text-left transition ${
                    vehicleType === "CAR"
                      ? "border-[#FE181A] bg-[#FFF1F1]/50"
                      : "border-zinc-200 bg-white hover:border-zinc-300"
                  }`}
                >
                  <img
                    src="/images/vehicle-car.webp"
                    alt="Car"
                    className="h-9 w-9 shrink-0 rounded-lg object-contain"
                  />
                  <div>
                    <p className="text-xs font-bold text-[#0B0B0D]">Car</p>
                    <p className="text-[11px] font-medium text-zinc-500">
                      4-wheel
                    </p>
                  </div>
                  {vehicleType === "CAR" && (
                    <span className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full bg-[#FE181A] text-white">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setVehicleType("MOTORCYCLE");
                    setVehicleMake("");
                    setVehicleModel("");
                    setCustomVehicleDetails("");
                  }}
                  aria-pressed={vehicleType === "MOTORCYCLE"}
                  className={`relative flex cursor-pointer items-center gap-2.5 rounded-2xl border-2 px-3 py-2.5 text-left transition ${
                    vehicleType === "MOTORCYCLE"
                      ? "border-[#FE181A] bg-[#FFF1F1]/50"
                      : "border-zinc-200 bg-white hover:border-zinc-300"
                  }`}
                >
                  <img
                    src="/images/vehicle-motorcycle.webp"
                    alt="Motorcycle"
                    className="h-9 w-9 shrink-0 rounded-lg object-contain"
                  />
                  <div>
                    <p className="text-xs font-bold text-[#0B0B0D]">
                      Motorcycle
                    </p>
                    <p className="text-[11px] font-medium text-zinc-500">
                      2-wheel
                    </p>
                  </div>
                  {vehicleType === "MOTORCYCLE" && (
                    <span className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full bg-[#FE181A] text-white">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Make
                  </span>
                  <div className="relative flex min-h-[46px] items-center rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3.5 focus-within:border-[#FE181A] focus-within:bg-white">
                    <Car className="mr-2 h-4 w-4 shrink-0 text-zinc-400" />
                    <select
                      value={vehicleMake}
                      onChange={(e) => {
                        setVehicleMake(e.target.value);
                        setVehicleModel("");
                        setCustomVehicleDetails("");
                      }}
                      required
                      className="w-full cursor-pointer appearance-none bg-transparent pr-6 text-sm font-medium text-[#0B0B0D] focus:outline-none"
                    >
                      <option value="">Select make</option>
                      {availableMakes.map((make) => (
                        <option key={make} value={make}>
                          {make}
                        </option>
                      ))}
                      <option value="OTHER">Other (specify)</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3.5 h-4 w-4 text-zinc-400" />
                  </div>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Model
                  </span>
                  <div className="relative flex min-h-[46px] items-center rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3.5 focus-within:border-[#FE181A] focus-within:bg-white">
                    <select
                      value={vehicleMake === "OTHER" ? "OTHER" : vehicleModel}
                      onChange={(e) => {
                        setVehicleModel(e.target.value);
                        if (e.target.value !== "OTHER") {
                          setCustomVehicleDetails("");
                        }
                      }}
                      disabled={!vehicleMake || vehicleMake === "OTHER"}
                      required={vehicleMake !== "OTHER"}
                      className="w-full cursor-pointer appearance-none bg-transparent pr-6 text-sm font-medium text-[#0B0B0D] focus:outline-none disabled:cursor-not-allowed disabled:text-zinc-400"
                    >
                      <option value="">
                        {vehicleMake === "OTHER"
                          ? "Specify below"
                          : vehicleMake
                            ? "Select model"
                            : "Select make first"}
                      </option>
                      {availableModels.map((model) => (
                        <option key={model} value={model}>
                          {model}
                        </option>
                      ))}
                      {vehicleMake && vehicleMake !== "OTHER" && (
                        <option value="OTHER">Other (specify)</option>
                      )}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3.5 h-4 w-4 text-zinc-400" />
                  </div>
                </label>
              </div>

              {(vehicleMake === "OTHER" || vehicleModel === "OTHER") && (
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Specify Vehicle
                  </span>
                  <input
                    type="text"
                    value={customVehicleDetails}
                    onChange={(e) => setCustomVehicleDetails(e.target.value)}
                    required
                    placeholder="e.g. Toyota Yaris 2023"
                    className="min-h-[46px] rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3.5 text-sm text-[#0B0B0D] focus:border-[#FE181A] focus:bg-white focus:outline-none"
                  />
                </label>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Plate number
                  </span>
                  <div className="flex min-h-[46px] items-center gap-2 rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3 focus-within:border-[#FE181A] focus-within:bg-white">
                    <CreditCard className="h-4 w-4 shrink-0 text-zinc-400" />
                    <input
                      type="text"
                      value={plateNumber}
                      onChange={(e) =>
                        setPlateNumber(e.target.value.toUpperCase())
                      }
                      required
                      maxLength={12}
                      placeholder="NAA 4821"
                      className="w-full bg-transparent font-mono text-sm font-bold uppercase text-[#0B0B0D] placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-zinc-400 focus:outline-none"
                    />
                  </div>
                </label>

                <label className="flex min-h-[46px] cursor-pointer items-center gap-2.5 rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3.5 text-xs font-semibold text-zinc-700">
                  <input
                    type="checkbox"
                    checked={setAsDefault}
                    onChange={(e) => setSetAsDefault(e.target.checked)}
                    className="h-4 w-4 accent-[#FE181A]"
                  />
                  <span>Set as default vehicle</span>
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  OR/CR Document (JPG, PNG, WebP, PDF · 5 MB max)
                </span>
                <label className="flex cursor-pointer items-center justify-between gap-2 rounded-2xl border border-dashed border-zinc-300 bg-[#F5F5F7] px-3.5 py-2.5 text-xs transition hover:border-[#FE181A] hover:bg-white">
                  <span className="flex min-w-0 items-center gap-2 font-semibold text-[#0B0B0D]">
                    <FileText className="h-4 w-4 shrink-0 text-[#FE181A]" />
                    <span className="truncate">
                      {vehicleOrcrFile
                        ? vehicleOrcrFile.name
                        : "Upload OR/CR for this vehicle"}
                    </span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 font-bold text-zinc-700 shadow-xs">
                    <Upload className="h-3 w-3" />
                    {vehicleOrcrFile ? "Change" : "Upload"}
                  </span>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                    className="sr-only"
                    onChange={(e) => {
                      setVehicleOrcrFile(e.target.files?.[0] ?? null);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={addingVehicle}
                className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0B0B0D] px-5 py-2 text-sm font-bold text-white transition hover:bg-zinc-800 disabled:opacity-60"
              >
                <Plus className="h-4 w-4 text-[#FE181A]" />
                <span>{addingVehicle ? "Adding vehicle..." : "Add Vehicle"}</span>
              </button>
            </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
