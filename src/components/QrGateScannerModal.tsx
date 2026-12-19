"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileText,
  LogIn,
  LogOut,
  QrCode,
  RefreshCw,
  Search,
  Upload,
  Wallet,
  X,
} from "lucide-react";
import {
  calculateOpenTimeBilling,
  formatPeso,
  formatTimeRange,
} from "@/lib/format";
import { parseSanParkQrPayload } from "@/lib/qr";

interface ScannedBookingVehicle {
  id: string;
  plateNumber: string;
  orcrDocumentName: string | null;
  isDefault: boolean;
}

interface ScannedBooking {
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
    licenseNumber: string | null;
    orcrDocumentName: string | null;
    driversLicenseName: string | null;
    walletBalance: number;
    vehicles: ScannedBookingVehicle[];
  };
  establishment: {
    id: string;
    name: string;
    area: string;
  };
  payment: {
    status: string;
    method: string | null;
    provider: string;
    paidAt: string | null;
  } | null;
}

interface QrGateScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBookingUpdated: (message: string) => Promise<void>;
}

const EXIT_METHODS = ["CASH", "WALLET", "GCASH", "MAYA", "QRPH", "CARD"] as const;
type ExitMethod = (typeof EXIT_METHODS)[number];

export function QrGateScannerModal({
  isOpen,
  onClose,
  onBookingUpdated,
}: QrGateScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScanAttemptRef = useRef<number>(0);
  const isLookingUpRef = useRef<boolean>(false);

  const [cameraState, setCameraState] = useState<
    "idle" | "starting" | "active" | "error"
  >("idle");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraRetryKey, setCameraRetryKey] = useState(0);

  const [manualInput, setManualInput] = useState("");
  const [lookupBusy, setLookupBusy] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [booking, setBooking] = useState<ScannedBooking | null>(null);
  const [exitMethod, setExitMethod] = useState<ExitMethod>("CASH");
  const [billingNowMs, setBillingNowMs] = useState<number>(0);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const lookupCode = useCallback(
    async (raw: string) => {
      if (isLookingUpRef.current) return;
      const parsed = parseSanParkQrPayload(raw);
      if (!parsed) {
        setErrorMsg(
          "Not a valid SanPark QR code or booking reference (expected SP-XXXX).",
        );
        return;
      }

      isLookingUpRef.current = true;
      setLookupBusy(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      try {
        const res = await fetch(
          `/api/admin/bookings/lookup?code=${encodeURIComponent(raw.trim())}`,
        );
        const data = (await res.json()) as {
          booking?: ScannedBooking;
          error?: string;
        };

        if (!res.ok || !data.booking) {
          setErrorMsg(data.error || "Could not find reservation.");
          return;
        }

        stopCamera();
        setCameraState("idle");
        setBooking(data.booking);
        setBillingNowMs(Date.now());
        setExitMethod("CASH");
      } catch {
        setErrorMsg("Network error while looking up reservation.");
      } finally {
        isLookingUpRef.current = false;
        setLookupBusy(false);
      }
    },
    [stopCamera],
  );

  // Manage camera stream lifecycle while scanning is active.
  useEffect(() => {
    if (!isOpen || booking !== null) {
      stopCamera();
      return;
    }

    let cancelled = false;

    async function startCamera() {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== "function"
      ) {
        if (!cancelled) {
          setCameraState("error");
          setCameraError(
            "Camera access is unavailable in this browser context (HTTPS or localhost is required). Use Upload QR Image or type/scan a code below.",
          );
        }
        return;
      }

      setCameraState("starting");
      setCameraError(null);

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) {
          stream.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
          return;
        }

        video.srcObject = stream;
        await video.play();
        if (cancelled) {
          stopCamera();
          return;
        }

        setCameraState("active");

        const scanFrame = (timestamp: number) => {
          if (cancelled) return;
          if (timestamp - lastScanAttemptRef.current >= 150) {
            lastScanAttemptRef.current = timestamp;
            const currentVideo = videoRef.current;
            const canvas = canvasRef.current;
            if (
              currentVideo &&
              canvas &&
              currentVideo.readyState >= currentVideo.HAVE_ENOUGH_DATA &&
              currentVideo.videoWidth > 0 &&
              currentVideo.videoHeight > 0 &&
              !isLookingUpRef.current
            ) {
              const ctx = canvas.getContext("2d", {
                willReadFrequently: true,
              });
              if (ctx) {
                canvas.width = currentVideo.videoWidth;
                canvas.height = currentVideo.videoHeight;
                ctx.drawImage(currentVideo, 0, 0, canvas.width, canvas.height);
                const imageData = ctx.getImageData(
                  0,
                  0,
                  canvas.width,
                  canvas.height,
                );
                const code = jsQR(
                  imageData.data,
                  imageData.width,
                  imageData.height,
                  { inversionAttempts: "dontInvert" },
                );
                if (code && code.data) {
                  void lookupCode(code.data);
                  return;
                }
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanFrame);
        };

        rafRef.current = requestAnimationFrame(scanFrame);
      } catch (err) {
        if (cancelled) return;
        const name = err instanceof Error ? err.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setCameraError(
            "Camera permission denied. Allow camera access or use Upload QR Image / code input below.",
          );
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setCameraError(
            "No camera detected on this device. Use Upload QR Image or enter the SP-XXXX code below.",
          );
        } else {
          setCameraError(
            "Could not start camera preview. Use Upload QR Image or enter the SP-XXXX code below.",
          );
        }
        setCameraState("error");
      }
    }

    void startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [isOpen, booking, cameraRetryKey, lookupCode, stopCamera]);

  // Keep Open-Time billing fresh while verification card is open.
  useEffect(() => {
    if (!isOpen || !booking || !booking.isOpenTime || booking.status !== "CHECKED_IN") {
      return;
    }
    const interval = setInterval(() => {
      setBillingNowMs(Date.now());
    }, 15_000);
    return () => clearInterval(interval);
  }, [isOpen, booking]);

  // Allow closing via Escape key.
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        stopCamera();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose, stopCamera]);

  // Reset modal state on close.
  const handleClose = useCallback(() => {
    stopCamera();
    setBooking(null);
    setErrorMsg(null);
    setSuccessMsg(null);
    setManualInput("");
    setCameraError(null);
    setCameraState("idle");
    onClose();
  }, [onClose, stopCamera]);

  function handleScanNext() {
    setBooking(null);
    setErrorMsg(null);
    setSuccessMsg(null);
    setManualInput("");
    setExitMethod("CASH");
    setCameraRetryKey((k) => k + 1);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.decoding = "async";

      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("IMAGE_LOAD_FAILED"));
        img.src = objectUrl;
      });

      const maxDim = 1200;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));

      const offscreen = document.createElement("canvas");
      offscreen.width = width;
      offscreen.height = height;
      const ctx = offscreen.getContext("2d", { willReadFrequently: true });
      URL.revokeObjectURL(objectUrl);

      if (!ctx) {
        setErrorMsg("Could not read image data.");
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      const imageData = ctx.getImageData(0, 0, width, height);
      const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: "attemptBoth",
      });

      if (!decoded || !decoded.data) {
        setErrorMsg("No QR code found in that image. Try a clearer photo or screenshot.");
        return;
      }

      await lookupCode(decoded.data);
    } catch {
      setErrorMsg("Could not decode the selected image.");
    }
  }

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!manualInput.trim()) return;
    await lookupCode(manualInput);
  }

  async function handleConfirmCheckIn() {
    if (!booking) return;
    setActionBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch(`/api/admin/bookings/${booking.id}/checkin`, {
        method: "POST",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || "Could not check in reservation.");
        return;
      }

      setBooking({
        ...booking,
        status: "CHECKED_IN",
        checkedInAt: new Date().toISOString(),
      });
      setBillingNowMs(Date.now());
      const message = `Driver ${booking.user.name} (${booking.plateNumber}) checked in via QR pass.`;
      setSuccessMsg(message);
      await onBookingUpdated(message);
    } catch {
      setErrorMsg("Network error while checking in.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleCompleteCheckOut() {
    if (!booking) return;
    setActionBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch(`/api/admin/bookings/${booking.id}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentMethod: exitMethod }),
      });
      const data = (await res.json()) as {
        balanceDue?: number;
        booking?: { hours: number; totalAmount: number };
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error || "Could not check out reservation.");
        return;
      }

      const balanceDue = data.balanceDue ?? 0;
      const updatedBooking: ScannedBooking = {
        ...booking,
        status: "COMPLETED",
        checkedOutAt: new Date().toISOString(),
        hours: data.booking?.hours ?? booking.hours,
        totalAmount: data.booking?.totalAmount ?? booking.totalAmount,
        exitPaymentMethod: booking.isOpenTime ? exitMethod : null,
      };
      setBooking(updatedBooking);

      const message =
        balanceDue > 0
          ? `Checked out ${booking.plateNumber}. Exit balance ${formatPeso(balanceDue)} settled via ${exitMethod}.`
          : `Checked out ${booking.plateNumber} and released slot.`;
      setSuccessMsg(message);
      await onBookingUpdated(message);
    } catch {
      setErrorMsg("Network error while checking out.");
    } finally {
      setActionBusy(false);
    }
  }

  if (!isOpen) return null;

  const liveBilling =
    booking &&
    booking.isOpenTime &&
    booking.status === "CHECKED_IN" &&
    billingNowMs > 0
      ? calculateOpenTimeBilling(
          booking.startTime,
          new Date(
            Math.max(billingNowMs, new Date(booking.startTime).getTime()),
          ),
          booking.hourlyRateApplied,
          booking.depositAmount,
        )
      : null;

  const walletShortfall =
    liveBilling !== null &&
    exitMethod === "WALLET" &&
    booking !== null &&
    booking.user.walletBalance < liveBilling.balanceDue;

  const matchedVehicle = booking?.user.vehicles.find(
    (v) => v.plateNumber === booking.plateNumber,
  );
  const hasOrcr = Boolean(
    matchedVehicle?.orcrDocumentName || booking?.user.orcrDocumentName,
  );
  const orcrHref =
    booking && matchedVehicle
      ? `/api/users/${booking.user.id}/documents/orcr?vehicleId=${matchedVehicle.id}`
      : booking
        ? `/api/users/${booking.user.id}/documents/orcr`
        : "#";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-gate-scanner-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-zinc-800 bg-white shadow-2xl">
        {/* Matte-Black Header */}
        <div className="flex items-center justify-between gap-3 bg-[#0B0B0D] px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FE181A]/15 text-[#FE181A]">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="qr-gate-scanner-title"
                className="font-display text-lg font-extrabold tracking-tight"
              >
                {booking ? "Gate Verification Card" : "QR Gate Scanner"}
              </h2>
              <p className="text-xs text-zinc-400">
                {booking
                  ? "Verify plate & documents before updating gate status."
                  : "Scan a driver's SanPark pass, upload an image, or enter SP-XXXX."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close scanner"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/10 text-zinc-300 transition hover:bg-white/20 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FE181A]" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {!booking ? (
            /* SCANNING STATE */
            <div className="space-y-4">
              {/* Camera Viewfinder */}
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-3xl bg-[#0B0B0D]">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${
                    cameraState === "active" ? "opacity-100" : "opacity-0"
                  }`}
                />
                <canvas ref={canvasRef} className="hidden" />

                {/* Corner Brackets */}
                {cameraState === "active" && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="relative h-52 w-52 sm:h-56 sm:w-56">
                      <span className="absolute left-0 top-0 h-8 w-8 rounded-tl-xl border-l-4 border-t-4 border-[#FE181A]" />
                      <span className="absolute right-0 top-0 h-8 w-8 rounded-tr-xl border-r-4 border-t-4 border-[#FE181A]" />
                      <span className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-xl border-b-4 border-l-4 border-[#FE181A]" />
                      <span className="absolute bottom-0 right-0 h-8 w-8 rounded-br-xl border-b-4 border-r-4 border-[#FE181A]" />
                    </div>
                  </div>
                )}

                {cameraState === "starting" && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-zinc-300">
                    <Camera className="h-8 w-8 animate-pulse text-[#FE181A]" />
                    <p className="text-sm font-semibold">Starting camera...</p>
                  </div>
                )}

                {cameraState === "error" && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-zinc-200">
                    <Camera className="h-9 w-9 text-[#FE181A]" />
                    <p className="max-w-xs text-sm text-zinc-300">
                      {cameraError}
                    </p>
                    <button
                      type="button"
                      onClick={() => setCameraRetryKey((k) => k + 1)}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full bg-white/10 px-4 text-xs font-bold text-white transition hover:bg-white/20"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Retry Camera</span>
                    </button>
                  </div>
                )}

                {lookupBusy && (
                  <div className="absolute inset-0 flex items-center justify-center bg-[#0B0B0D]/80 text-sm font-bold text-white">
                    Looking up reservation...
                  </div>
                )}
              </div>

              {/* Upload QR Image Fallback */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-zinc-500">
                  No camera handy? Upload a QR screenshot or scan with a USB scanner.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={lookupBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-4 text-xs font-bold text-[#0B0B0D] transition hover:border-[#FE181A] hover:text-[#D91012] disabled:opacity-50"
                >
                  <Upload className="h-3.5 w-3.5 text-[#FE181A]" />
                  <span>Upload QR Image</span>
                </button>
              </div>

              {/* Quick Code / USB Scanner Input */}
              <form
                onSubmit={handleManualSubmit}
                className="flex flex-col gap-2 border-t border-zinc-100 pt-4 sm:flex-row"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-zinc-400" />
                  <input
                    type="text"
                    value={manualInput}
                    onChange={(e) => setManualInput(e.target.value)}
                    placeholder="Enter SP-XXXX or paste QR JSON..."
                    className="min-h-[44px] w-full rounded-2xl border border-zinc-300 bg-[#F5F5F7] pl-10 pr-3.5 text-sm text-[#0B0B0D] focus:border-[#FE181A] focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={lookupBusy || !manualInput.trim()}
                  className="min-h-[44px] cursor-pointer rounded-full bg-[#0B0B0D] px-6 text-sm font-bold text-white transition hover:bg-zinc-800 disabled:opacity-50"
                >
                  {lookupBusy ? "Searching..." : "Look Up"}
                </button>
              </form>
            </div>
          ) : (
            /* GATE VERIFICATION CARD STATE */
            <div className="space-y-4">
              <div className="rounded-3xl border border-zinc-200 bg-[#F5F5F7] p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#D91012]">
                      {booking.establishment.area} · {booking.establishment.name}
                    </p>
                    <p className="mt-1 font-mono text-2xl font-extrabold tracking-wider text-[#0B0B0D]">
                      {booking.referenceCode}
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-bold uppercase ${
                      booking.status === "CONFIRMED" ||
                      booking.status === "CHECKED_IN"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : booking.status === "PENDING"
                          ? "border-amber-200 bg-amber-50 text-amber-800"
                          : "border-zinc-200 bg-white text-zinc-600"
                    }`}
                  >
                    {booking.status.replace("_", " ")}
                  </span>
                </div>

                {/* Vehicle & Plate Highlight */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0B0B0D] px-4 py-3 text-white">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                      Expected Plate ({booking.vehicleType})
                    </p>
                    <p className="font-mono text-xl font-extrabold tracking-widest">
                      {booking.plateNumber}
                    </p>
                  </div>
                  {booking.user.vehicleDetails && (
                    <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-zinc-200">
                      {booking.user.vehicleDetails}
                    </span>
                  )}
                </div>

                {/* Driver & Schedule Info */}
                <dl className="mt-4 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-semibold text-zinc-500">
                      Driver
                    </dt>
                    <dd className="font-bold text-[#0B0B0D]">
                      {booking.user.name}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-zinc-500">
                      Schedule
                    </dt>
                    <dd className="font-semibold text-[#0B0B0D]">
                      {formatTimeRange(booking.startTime, booking.endTime)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-zinc-500">
                      {booking.isOpenTime ? "Deposit Paid" : "Amount Paid"}
                    </dt>
                    <dd className="font-mono font-bold text-[#0B0B0D]">
                      {formatPeso(
                        booking.isOpenTime
                          ? booking.depositAmount
                          : booking.totalAmount,
                      )}
                      {booking.payment?.method
                        ? ` · ${booking.payment.method}`
                        : ""}
                    </dd>
                  </div>
                  {booking.user.licenseNumber && (
                    <div>
                      <dt className="text-xs font-semibold text-zinc-500">
                        License No.
                      </dt>
                      <dd className="font-mono font-semibold text-[#0B0B0D]">
                        {booking.user.licenseNumber}
                      </dd>
                    </div>
                  )}
                </dl>

                {/* Verification Documents */}
                {(hasOrcr || booking.user.driversLicenseName) && (
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-zinc-200 pt-3">
                    <span className="text-xs font-semibold text-zinc-500">
                      Documents:
                    </span>
                    {hasOrcr && (
                      <a
                        href={orcrHref}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#D91012] ring-1 ring-zinc-200 transition hover:ring-[#FE181A]"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>View OR/CR</span>
                      </a>
                    )}
                    {booking.user.driversLicenseName && (
                      <a
                        href={`/api/users/${booking.user.id}/documents/license`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#D91012] ring-1 ring-zinc-200 transition hover:ring-[#FE181A]"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>View License</span>
                      </a>
                    )}
                  </div>
                )}
              </div>

              {/* Action Controls by Status */}
              {booking.status === "CONFIRMED" && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={handleConfirmCheckIn}
                  className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#FE181A] px-6 text-sm font-bold text-white shadow-sm transition hover:bg-[#D91012] disabled:opacity-60"
                >
                  <LogIn className="h-4 w-4" />
                  <span>
                    {actionBusy ? "Checking In..." : "Confirm Check-In"}
                  </span>
                </button>
              )}

              {booking.status === "CHECKED_IN" && (
                <div className="space-y-3">
                  {booking.isOpenTime && liveBilling && (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm">
                      <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
                        Open-Time Exit Settlement
                      </p>
                      <div className="mt-2 grid grid-cols-3 gap-2 font-mono text-xs">
                        <div>
                          <p className="font-sans text-zinc-600">Billed</p>
                          <p className="font-bold text-[#0B0B0D]">
                            {liveBilling.billedHours} hr
                            {liveBilling.billedHours > 1 ? "s" : ""}
                          </p>
                        </div>
                        <div>
                          <p className="font-sans text-zinc-600">Deposit</p>
                          <p className="font-bold text-[#0B0B0D]">
                            {formatPeso(booking.depositAmount)}
                          </p>
                        </div>
                        <div>
                          <p className="font-sans text-zinc-600">Est. Total</p>
                          <p className="font-bold text-[#0B0B0D]">
                            {formatPeso(liveBilling.totalAmount)}
                          </p>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-amber-200 pt-2">
                        <span className="font-bold text-amber-950">
                          Balance Due
                        </span>
                        <span className="font-mono text-xl font-extrabold text-[#D91012]">
                          {formatPeso(liveBilling.balanceDue)}
                        </span>
                      </div>

                      <div className="mt-3">
                        <label
                          htmlFor="qr-exit-method"
                          className="mb-1 block text-xs font-bold text-zinc-700"
                        >
                          Settlement Method
                        </label>
                        <select
                          id="qr-exit-method"
                          value={exitMethod}
                          onChange={(e) =>
                            setExitMethod(e.target.value as ExitMethod)
                          }
                          className="min-h-[42px] w-full rounded-xl border border-amber-300 bg-white px-3 text-sm font-semibold text-[#0B0B0D] focus:border-[#FE181A] focus:outline-none"
                        >
                          {EXIT_METHODS.map((method) => (
                            <option key={method} value={method}>
                              {method}
                            </option>
                          ))}
                        </select>
                        {exitMethod === "WALLET" && (
                          <p
                            className={`mt-2 flex items-center gap-1.5 text-xs font-semibold ${
                              walletShortfall
                                ? "text-[#D91012]"
                                : "text-emerald-800"
                            }`}
                          >
                            <Wallet className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              Driver wallet balance:{" "}
                              {formatPeso(booking.user.walletBalance)}
                              {walletShortfall
                                ? " (insufficient for balance due — pick another method)"
                                : ""}
                            </span>
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={actionBusy || walletShortfall}
                    onClick={handleCompleteCheckOut}
                    className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0B0B0D] px-6 text-sm font-bold text-white shadow-sm transition hover:bg-zinc-800 disabled:opacity-60"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>
                      {actionBusy ? "Checking Out..." : "Complete Check-Out"}
                    </span>
                  </button>
                </div>
              )}

              {booking.status !== "CONFIRMED" &&
                booking.status !== "CHECKED_IN" && (
                  <div className="rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-700">
                    {booking.status === "PENDING" &&
                      "This reservation is still awaiting payment and cannot be checked in yet."}
                    {booking.status === "COMPLETED" &&
                      "This reservation is already completed. No further gate action is needed."}
                    {booking.status === "CANCELLED" &&
                      "This reservation was cancelled and cannot be checked in."}
                    {booking.status === "EXPIRED" &&
                      "This reservation hold has expired and cannot be checked in."}
                  </div>
                )}

              <div className="flex flex-col gap-2 border-t border-zinc-100 pt-3 sm:flex-row">
                <button
                  type="button"
                  onClick={handleScanNext}
                  className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-zinc-300 bg-white px-5 text-sm font-bold text-[#0B0B0D] transition hover:border-[#FE181A] hover:text-[#D91012]"
                >
                  <QrCode className="h-4 w-4 text-[#FE181A]" />
                  <span>Scan Next Vehicle</span>
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="min-h-[44px] cursor-pointer rounded-full border border-zinc-200 bg-zinc-100 px-6 text-sm font-bold text-zinc-700 transition hover:bg-zinc-200"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
