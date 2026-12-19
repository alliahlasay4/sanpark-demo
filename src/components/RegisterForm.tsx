"use client";

import { useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  FileText,
  IdCard,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Upload,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { getVehicleMakes, getVehicleModels } from "@/lib/vehicles";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ACCEPTED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/pdf",
]);
const ACCEPTED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp", ".pdf"];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isSupportedDocument(file: File): boolean {
  if (ACCEPTED_TYPES.has(file.type.toLowerCase())) return true;
  const lower = file.name.toLowerCase();
  return ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

interface DocumentUploadFieldProps {
  label: string;
  helperText: string;
  file: File | null;
  onChange: (file: File | null) => void;
  onValidationError: (message: string | null) => void;
}

function DocumentUploadField({
  label,
  helperText,
  file,
  onChange,
  onValidationError,
}: DocumentUploadFieldProps) {
  const inputId = useId();
  const previewUrl = useMemo(() => {
    if (!file || !file.type.startsWith("image/")) return null;
    return URL.createObjectURL(file);
  }, [file]);

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function handleFileSelected(selected: File | null) {
    if (!selected) return;
    if (!isSupportedDocument(selected)) {
      onValidationError(
        `${label} must be a JPG, PNG, WebP, or PDF file.`,
      );
      return;
    }
    if (selected.size > MAX_FILE_BYTES) {
      onValidationError(`${label} must be 5 MB or smaller.`);
      return;
    }
    onValidationError(null);
    onChange(selected);
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
          {label} <span className="text-[#FE181A]">*</span>
        </span>
        <span className="text-[11px] font-medium text-zinc-400">
          JPG, PNG, WebP, PDF · Max 5 MB
        </span>
      </div>

      {file ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3">
          <div className="flex min-w-0 items-center gap-3">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={`${label} preview`}
                className="h-11 w-11 shrink-0 rounded-xl border border-emerald-200 object-cover"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <FileText className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#0B0B0D]">
                {file.name}
              </p>
              <p className="text-xs font-medium text-emerald-700">
                Ready · {formatFileSize(file.size)}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <label
              htmlFor={inputId}
              className="cursor-pointer rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-bold text-[#0B0B0D] transition hover:border-zinc-300"
            >
              Replace
            </label>
            <button
              type="button"
              onClick={() => onChange(null)}
              aria-label={`Remove ${label}`}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-zinc-500 transition hover:bg-white hover:text-[#FE181A]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFileSelected(e.dataTransfer.files?.[0] ?? null);
          }}
          className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-zinc-300 bg-[#F5F5F7] px-4 py-3.5 transition hover:border-[#FE181A] hover:bg-white"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#FE181A] shadow-xs">
            <Upload className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[#0B0B0D]">
              Tap or drop to upload {label}
            </p>
            <p className="text-xs text-zinc-500">{helperText}</p>
          </div>
        </label>
      )}

      <input
        id={inputId}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
        className="sr-only"
        onChange={(e) => {
          handleFileSelected(e.target.files?.[0] ?? null);
          e.target.value = "";
        }}
      />
    </div>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const [accountRole, setAccountRole] = useState<"DRIVER" | "HOST">("DRIVER");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [defaultVehicleType, setDefaultVehicleType] = useState<
    "CAR" | "MOTORCYCLE"
  >("CAR");
  const [vehicleMake, setVehicleMake] = useState("");
  const [vehicleModel, setVehicleModel] = useState("");
  const [customVehicleDetails, setCustomVehicleDetails] = useState("");
  const [defaultPlateNumber, setDefaultPlateNumber] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [orcrDocument, setOrcrDocument] = useState<File | null>(null);
  const [driversLicense, setDriversLicense] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const availableMakes = useMemo(
    () => getVehicleMakes(defaultVehicleType),
    [defaultVehicleType],
  );
  const availableModels = useMemo(() => {
    if (!vehicleMake || vehicleMake === "OTHER") return [];
    return getVehicleModels(defaultVehicleType, vehicleMake);
  }, [defaultVehicleType, vehicleMake]);

  const resolvedVehicleDetails = useMemo(() => {
    if (vehicleMake === "OTHER") {
      return customVehicleDetails.trim();
    }
    if (!vehicleMake) return "";
    if (vehicleModel === "OTHER") {
      const custom = customVehicleDetails.trim();
      return custom ? `${vehicleMake} ${custom}` : "";
    }
    if (!vehicleModel) return "";
    return `${vehicleMake} ${vehicleModel}`;
  }, [vehicleMake, vehicleModel, customVehicleDetails]);

  function handleVehicleTypeChange(nextType: "CAR" | "MOTORCYCLE") {
    if (nextType === defaultVehicleType) return;
    setDefaultVehicleType(nextType);
    setVehicleMake("");
    setVehicleModel("");
    setCustomVehicleDetails("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (accountRole === "HOST") {
      setSubmitting(true);
      try {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            role: "HOST",
            name: name.trim(),
            email: email.trim(),
            phone: phone.trim(),
            password,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Could not create host account.");
          setSubmitting(false);
          return;
        }
        router.push("/host");
        router.refresh();
      } catch {
        setError("Network error while creating host account.");
        setSubmitting(false);
      }
      return;
    }

    if (!resolvedVehicleDetails) {
      setError("Please select or enter your vehicle make and model.");
      return;
    }
    if (!defaultPlateNumber.trim()) {
      setError("Please enter your vehicle plate number.");
      return;
    }
    if (!licenseNumber.trim()) {
      setError("Please enter your driver's license number.");
      return;
    }
    if (!orcrDocument) {
      setError("Please upload your vehicle OR/CR document.");
      return;
    }
    if (!driversLicense) {
      setError("Please upload your driver's license.");
      return;
    }

    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append("role", "DRIVER");
      formData.append("name", name.trim());
      formData.append("email", email.trim());
      formData.append("phone", phone.trim());
      formData.append("defaultVehicleType", defaultVehicleType);
      formData.append("vehicleDetails", resolvedVehicleDetails);
      formData.append("defaultPlateNumber", defaultPlateNumber.trim());
      formData.append("licenseNumber", licenseNumber.trim());
      formData.append("password", password);
      formData.append("orcrDocument", orcrDocument);
      formData.append("driversLicense", driversLicense);

      const res = await fetch("/api/auth/register", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create account.");
        setSubmitting(false);
        return;
      }

      router.push("/explore");
      router.refresh();
    } catch {
      setError("Network error while creating account.");
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col lg:grid lg:grid-cols-2">
      {/* Mobile Curved Dark Automotive Hero (< lg) */}
      <div className="relative h-52 w-full overflow-hidden bg-[#0B0B0D] lg:hidden">
        <img
          src="/images/auth-hero.webp"
          alt="SanPark dark garage showcase"
          className="h-full w-full object-cover object-center opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0D] via-[#0B0B0D]/35 to-transparent" />
        <div className="absolute bottom-11 left-6 right-6">
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#FE181A]">
            Join SanPark
          </p>
          <p className="mt-0.5 font-display text-xl font-extrabold text-white">
            Create your verified driver account
          </p>
        </div>
      </div>

      {/* Desktop 50% Left Dark Showcase (lg+) */}
      <div className="relative hidden overflow-hidden bg-[#0B0B0D] text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <img
          src="/images/auth-hero.webp"
          alt="SanPark dark garage showcase"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-70"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0D] via-[#0B0B0D]/60 to-[#0B0B0D]/40" />

        <div className="relative z-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/40 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-zinc-200 backdrop-blur">
            <span className="h-2 w-2 rounded-full bg-[#FE181A]" />
            Philippines Parking Network
          </span>
        </div>

        <div className="relative z-10 max-w-lg">
          <h2 className="font-display text-4xl font-extrabold leading-tight tracking-tight text-white">
            One verified profile for every{" "}
            <span className="text-[#FE181A]">partner garage.</span>
          </h2>
          <p className="mt-3 text-base text-zinc-300">
            Submit your vehicle details, license number, OR/CR, and driver&apos;s license once during sign-up for faster gate entry and fewer booking errors.
          </p>

          <ul className="mt-6 space-y-3 text-sm font-medium text-zinc-200">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FE181A]" />
              <span>Pre-verified vehicle, plate, and license credentials</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FE181A]" />
              <span>2-tap bookings with auto-filled vehicle plate</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FE181A]" />
              <span>Pay seamlessly with GCash, Maya, QR Ph, or Card</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Right Column / Mobile Curved Sheet Form */}
      <div className="relative -mt-8 flex flex-1 items-center justify-center rounded-t-[32px] bg-white px-5 pb-12 pt-8 sm:px-8 lg:mt-0 lg:rounded-none lg:bg-[#F5F5F7] lg:p-10">
        <div className="w-full max-w-lg lg:rounded-3xl lg:border lg:border-zinc-200 lg:bg-white lg:p-8 lg:shadow-xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B0B0D]">
                {accountRole === "HOST"
                  ? "Become a SanPark Host"
                  : "Create your SanPark account"}
              </h1>
              <p className="mt-1 text-sm text-zinc-500">
                {accountRole === "HOST"
                  ? "List your parking space, check drivers in with QR, and track payouts."
                  : "Complete your driver profile, vehicle info, and documents in one step."}
              </p>
            </div>
            <span className="hidden shrink-0 items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-bold text-zinc-600 sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-[#FE181A]" />
              {accountRole === "HOST" ? "Host Account" : "1-Step Sign-Up"}
            </span>
          </div>

          {/* Account Role Toggle */}
          <div className="mt-5 grid grid-cols-2 gap-2 rounded-2xl bg-[#F5F5F7] p-1.5">
            <button
              type="button"
              onClick={() => {
                setAccountRole("DRIVER");
                setError(null);
              }}
              aria-pressed={accountRole === "DRIVER"}
              className={`min-h-[42px] cursor-pointer rounded-xl px-3 text-sm font-bold transition ${
                accountRole === "DRIVER"
                  ? "bg-[#0B0B0D] text-white shadow-sm"
                  : "text-zinc-600 hover:text-[#0B0B0D]"
              }`}
            >
              Driver
            </button>
            <button
              type="button"
              onClick={() => {
                setAccountRole("HOST");
                setError(null);
              }}
              aria-pressed={accountRole === "HOST"}
              className={`min-h-[42px] cursor-pointer rounded-xl px-3 text-sm font-bold transition ${
                accountRole === "HOST"
                  ? "bg-[#FE181A] text-white shadow-sm"
                  : "text-zinc-600 hover:text-[#0B0B0D]"
              }`}
            >
              Parking Host
            </button>
          </div>

          {accountRole === "HOST" && (
            <div className="mt-3 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-xs leading-relaxed text-zinc-600">
              Host accounts are dedicated to managing parking listings, QR gate check-ins, and payouts. Each lot you submit goes through quick Admin approval before going live.
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-5">
            {/* Section 1: Account Details */}
            <div className="space-y-3.5">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-zinc-400">
                1. Account Details
              </p>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Full name <span className="text-[#FE181A]">*</span>
                </span>
                <div className="flex min-h-[48px] items-center gap-2.5 rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3.5 focus-within:border-[#FE181A] focus-within:bg-white">
                  <User className="h-4 w-4 shrink-0 text-zinc-400" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    autoComplete="name"
                    placeholder="Juan Dela Cruz"
                    className="w-full bg-transparent text-base text-[#0B0B0D] placeholder:text-zinc-400 focus:outline-none"
                  />
                </div>
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Email address <span className="text-[#FE181A]">*</span>
                  </span>
                  <div className="flex min-h-[48px] items-center gap-2.5 rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3.5 focus-within:border-[#FE181A] focus-within:bg-white">
                    <Mail className="h-4 w-4 shrink-0 text-zinc-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      autoComplete="email"
                      placeholder="you@example.com"
                      className="w-full bg-transparent text-sm text-[#0B0B0D] placeholder:text-zinc-400 focus:outline-none"
                    />
                  </div>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Mobile (optional)
                  </span>
                  <div className="flex min-h-[48px] items-center gap-2 rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3 focus-within:border-[#FE181A] focus-within:bg-white">
                    <Phone className="h-4 w-4 shrink-0 text-zinc-400" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      autoComplete="tel"
                      placeholder="0917 000 0000"
                      className="w-full bg-transparent text-sm text-[#0B0B0D] placeholder:text-zinc-400 focus:outline-none"
                    />
                  </div>
                </label>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Password <span className="text-[#FE181A]">*</span>
                </span>
                <div className="flex min-h-[48px] items-center gap-2.5 rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3.5 focus-within:border-[#FE181A] focus-within:bg-white">
                  <Lock className="h-4 w-4 shrink-0 text-zinc-400" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="At least 6 characters"
                    className="w-full bg-transparent text-base text-[#0B0B0D] placeholder:text-zinc-400 focus:outline-none"
                  />
                </div>
              </label>
            </div>

            {/* Section 2: Vehicle & License (Driver only) */}
            {accountRole === "DRIVER" && (
            <>
            <div className="space-y-3.5 border-t border-zinc-100 pt-4">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-zinc-400">
                2. Vehicle &amp; Driver&apos;s License
              </p>

              <div className="flex flex-col gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Vehicle Type <span className="text-[#FE181A]">*</span>
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleVehicleTypeChange("CAR")}
                    aria-pressed={defaultVehicleType === "CAR"}
                    className={`relative flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-2 px-3 py-3 text-center transition sm:flex-row sm:items-center sm:gap-2.5 sm:py-2.5 sm:pl-2.5 sm:pr-8 sm:text-left ${
                      defaultVehicleType === "CAR"
                        ? "border-[#FE181A] bg-[#FFF1F1]/50"
                        : "border-zinc-200 bg-white hover:border-zinc-300"
                    }`}
                  >
                    <img
                      src="/images/vehicle-car.webp"
                      alt="Car"
                      className="h-11 w-14 shrink-0 rounded-lg object-contain sm:h-10 sm:w-10"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0B0B0D]">Car</p>
                      <p className="text-xs font-medium text-zinc-500">
                        4-wheel
                      </p>
                    </div>
                    {defaultVehicleType === "CAR" && (
                      <span className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full bg-[#FE181A] text-white">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleVehicleTypeChange("MOTORCYCLE")}
                    aria-pressed={defaultVehicleType === "MOTORCYCLE"}
                    className={`relative flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-2 px-3 py-3 text-center transition sm:flex-row sm:items-center sm:gap-2.5 sm:py-2.5 sm:pl-2.5 sm:pr-8 sm:text-left ${
                      defaultVehicleType === "MOTORCYCLE"
                        ? "border-[#FE181A] bg-[#FFF1F1]/50"
                        : "border-zinc-200 bg-white hover:border-zinc-300"
                    }`}
                  >
                    <img
                      src="/images/vehicle-motorcycle.webp"
                      alt="Motorcycle"
                      className="h-11 w-14 shrink-0 rounded-lg object-contain sm:h-10 sm:w-10"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0B0B0D]">
                        Motorcycle
                      </p>
                      <p className="text-xs font-medium text-zinc-500">
                        2-wheel
                      </p>
                    </div>
                    {defaultVehicleType === "MOTORCYCLE" && (
                      <span className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full bg-[#FE181A] text-white">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Vehicle make <span className="text-[#FE181A]">*</span>
                  </span>
                  <div className="relative flex min-h-[48px] items-center rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3.5 focus-within:border-[#FE181A] focus-within:bg-white">
                    <Car className="mr-2.5 h-4 w-4 shrink-0 text-zinc-400" />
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
                    Vehicle model <span className="text-[#FE181A]">*</span>
                  </span>
                  <div className="relative flex min-h-[48px] items-center rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3.5 focus-within:border-[#FE181A] focus-within:bg-white">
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
                    {vehicleMake === "OTHER"
                      ? "Specify vehicle make & model"
                      : `Specify ${vehicleMake} model`}{" "}
                    <span className="text-[#FE181A]">*</span>
                  </span>
                  <div className="flex min-h-[48px] items-center gap-2.5 rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3.5 focus-within:border-[#FE181A] focus-within:bg-white">
                    <Car className="h-4 w-4 shrink-0 text-zinc-400" />
                    <input
                      type="text"
                      value={customVehicleDetails}
                      onChange={(e) => setCustomVehicleDetails(e.target.value)}
                      required
                      placeholder={
                        vehicleMake === "OTHER"
                          ? defaultVehicleType === "MOTORCYCLE"
                            ? "e.g. Motorstar Easyride 150"
                            : "e.g. Foton Thunder"
                          : "e.g. Yaris 2023"
                      }
                      className="w-full bg-transparent text-sm text-[#0B0B0D] placeholder:text-zinc-400 focus:outline-none"
                    />
                  </div>
                </label>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Plate number <span className="text-[#FE181A]">*</span>
                  </span>
                  <div className="flex min-h-[48px] items-center gap-2 rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3 focus-within:border-[#FE181A] focus-within:bg-white">
                    <CreditCard className="h-4 w-4 shrink-0 text-zinc-400" />
                    <input
                      type="text"
                      value={defaultPlateNumber}
                      onChange={(e) =>
                        setDefaultPlateNumber(e.target.value.toUpperCase())
                      }
                      required
                      maxLength={12}
                      placeholder="NAA 4821"
                      className="w-full bg-transparent font-mono text-sm font-bold uppercase text-[#0B0B0D] placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-zinc-400 focus:outline-none"
                    />
                  </div>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    License number <span className="text-[#FE181A]">*</span>
                  </span>
                  <div className="flex min-h-[48px] items-center gap-2 rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3 focus-within:border-[#FE181A] focus-within:bg-white">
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
              </div>
            </div>

            {/* Section 3: Verification Documents */}
            <div className="space-y-3.5 border-t border-zinc-100 pt-4">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-zinc-400">
                3. Required Documents
              </p>

              <DocumentUploadField
                label="OR/CR Document"
                helperText="Latest Official Receipt & Certificate of Registration"
                file={orcrDocument}
                onChange={setOrcrDocument}
                onValidationError={setError}
              />

              <DocumentUploadField
                label="Driver's License"
                helperText="Clear photo or scan of your valid LTO driver's license"
                file={driversLicense}
                onChange={setDriversLicense}
                onValidationError={setError}
              />
            </div>
            </>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-2xl border border-rose-700/40 bg-rose-50 p-3.5 text-sm font-medium text-rose-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#FE181A] px-5 py-2.5 text-base font-bold text-white shadow-[0_6px_20px_rgba(254,24,26,0.35)] transition hover:bg-[#D91012] disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" />
              <span>{submitting ? "Creating account..." : "Create Account"}</span>
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-zinc-600">
            Already registered?{" "}
            <Link
              href="/login"
              className="font-bold text-[#D91012] hover:underline"
            >
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
