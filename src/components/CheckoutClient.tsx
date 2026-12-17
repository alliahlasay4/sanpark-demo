"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  Lock,
  QrCode,
  Smartphone,
} from "lucide-react";
import { formatPeso, formatTimeRange } from "@/lib/format";

interface CheckoutClientProps {
  booking: {
    id: string;
    referenceCode: string;
    plateNumber: string;
    vehicleType: string;
    startTime: string;
    endTime: string;
    hours: number;
    totalAmount: number;
    status: string;
    holdExpiresAt: string | null;
    establishment: {
      name: string;
      address: string;
      slug: string;
    };
    payment: {
      provider: string;
      checkoutUrl: string | null;
      status: string;
    } | null;
  };
  cancelledFlag: boolean;
}

const METHODS = [
  {
    id: "GCASH" as const,
    label: "GCash (Test Wallet)",
    desc: "Simulated GCash sandbox approval",
    icon: Smartphone,
  },
  {
    id: "MAYA" as const,
    label: "Maya (Test Wallet)",
    desc: "Simulated Maya e-wallet approval",
    icon: Smartphone,
  },
  {
    id: "QRPH" as const,
    label: "QR Ph (Test Scan)",
    desc: "Simulated QR Ph bank transfer",
    icon: QrCode,
  },
  {
    id: "CARD" as const,
    label: "Debit / Credit Card (Test)",
    desc: "Simulated Visa / Mastercard test card",
    icon: CreditCard,
  },
];

export function CheckoutClient({ booking, cancelledFlag }: CheckoutClientProps) {
  const router = useRouter();
  const [method, setMethod] = useState<"GCASH" | "MAYA" | "QRPH" | "CARD">("GCASH");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(
    cancelledFlag
      ? "Payment was cancelled before completion. You can try again below."
      : null,
  );
  const [secondsLeft, setSecondsLeft] = useState<number>(() => {
    if (!booking.holdExpiresAt) return 600;
    return Math.max(
      0,
      Math.floor((new Date(booking.holdExpiresAt).getTime() - Date.now()) / 1000),
    );
  });

  useEffect(() => {
    if (!booking.holdExpiresAt) return;
    const timer = setInterval(() => {
      const diff = Math.max(
        0,
        Math.floor(
          (new Date(booking.holdExpiresAt!).getTime() - Date.now()) / 1000,
        ),
      );
      setSecondsLeft(diff);
    }, 1000);
    return () => clearInterval(timer);
  }, [booking.holdExpiresAt]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const expired = secondsLeft <= 0 || booking.status === "EXPIRED";

  async function handleTestPayment(action: "APPROVE" | "FAIL") {
    setError(null);
    setProcessing(true);
    try {
      const res = await fetch("/api/payments/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: booking.id,
          action,
          method,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Payment could not be completed.");
        setProcessing(false);
        return;
      }

      if (data.paid) {
        router.push(`/bookings/${booking.id}?paid=1`);
        router.refresh();
      } else {
        setError(
          "Simulated payment declined. Choose a payment method and try again.",
        );
        setProcessing(false);
      }
    } catch {
      setError("Network error while verifying payment.");
      setProcessing(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-xl">
        {/* Matte-Black Top Header */}
        <div className="bg-[#0B0B0D] px-6 py-5 text-white sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-zinc-200">
                Test Mode Payment Gateway
              </span>
              <p className="mt-2 font-mono text-sm font-bold text-zinc-300">
                Ref: {booking.referenceCode}
              </p>
            </div>
            {!expired && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/15 px-3.5 py-1.5 font-mono text-xs font-bold tabular-nums text-amber-300">
                <Clock className="h-3.5 w-3.5" />
                Held for {mins}:{String(secs).padStart(2, "0")}
              </span>
            )}
          </div>

          <h1 className="mt-4 font-display text-2xl font-extrabold text-white">
            Complete your parking payment
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            No real money is charged in Test Mode. Approving confirms your slot and activates your QR pass.
          </p>
        </div>

        <div className="p-6 sm:p-8">
          {/* Summary Box */}
          <div className="space-y-2.5 rounded-2xl border border-zinc-200 bg-[#F5F5F7] p-4 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-zinc-500">Parking Lot</span>
              <span className="text-right font-bold text-[#0B0B0D]">
                {booking.establishment.name}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-zinc-500">Schedule</span>
              <span className="text-right font-semibold text-[#0B0B0D]">
                {formatTimeRange(booking.startTime, booking.endTime)}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-zinc-500">Vehicle & Plate</span>
              <span className="font-mono font-bold text-[#0B0B0D]">
                {booking.vehicleType} · {booking.plateNumber}
              </span>
            </div>
            <div className="flex justify-between border-t border-zinc-200 pt-2.5 text-lg font-extrabold text-[#0B0B0D]">
              <span>Total Amount</span>
              <span className="font-mono tabular-nums text-[#FE181A]">
                {formatPeso(booking.totalAmount)}
              </span>
            </div>
          </div>

          {expired ? (
            <div className="mt-6 rounded-2xl border border-rose-700/30 bg-rose-50 p-6 text-center">
              <p className="font-display text-lg font-bold text-rose-900">
                This 10-minute slot hold has expired.
              </p>
              <p className="mt-1 text-sm text-rose-800">
                Please select your time slot again to check current availability.
              </p>
              <Link
                href={`/parking/${booking.establishment.slug}`}
                className="mt-4 inline-flex min-h-[46px] items-center rounded-full bg-[#FE181A] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#D91012]"
              >
                Return to {booking.establishment.name}
              </Link>
            </div>
          ) : booking.payment?.provider === "PAYMONGO" &&
            booking.payment.checkoutUrl?.startsWith("http") ? (
            <div className="mt-6 space-y-4">
              <a
                href={booking.payment.checkoutUrl}
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#FE181A] px-5 py-3 text-base font-bold text-white shadow-[0_6px_20px_rgba(254,24,26,0.35)] hover:bg-[#D91012]"
              >
                <Lock className="h-4 w-4" />
                <span>
                  Proceed to PayMongo Test Checkout ({formatPeso(booking.totalAmount)})
                </span>
              </a>
            </div>
          ) : (
            <>
              <div className="mt-6">
                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Select Test Payment Method
                </h2>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {METHODS.map((m) => {
                    const Icon = m.icon;
                    const active = method === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMethod(m.id)}
                        aria-pressed={active}
                        className={`flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-3.5 text-left transition ${
                          active
                            ? "border-[#FE181A] bg-[#FFF1F1]/60"
                            : "border-zinc-200 bg-white hover:border-zinc-300"
                        }`}
                      >
                        <Icon
                          className={`mt-0.5 h-5 w-5 shrink-0 ${
                            active ? "text-[#FE181A]" : "text-zinc-500"
                          }`}
                        />
                        <div>
                          <p className="text-sm font-bold text-[#0B0B0D]">
                            {m.label}
                          </p>
                          <p className="text-xs text-zinc-500">{m.desc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2 rounded-2xl border border-rose-700/40 bg-rose-50 p-3.5 text-sm font-medium text-rose-900"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
                  <span>{error}</span>
                </div>
              )}

              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleTestPayment("APPROVE")}
                  className="inline-flex min-h-[52px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#FE181A] px-5 py-3 text-base font-bold text-white shadow-[0_6px_20px_rgba(254,24,26,0.35)] transition hover:bg-[#D91012] disabled:opacity-60"
                >
                  <CheckCircle2 className="h-5 w-5" />
                  <span>
                    {processing
                      ? "Confirming payment..."
                      : `Pay ${formatPeso(booking.totalAmount)} (Test Mode)`}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleTestPayment("FAIL")}
                  className="inline-flex min-h-[52px] cursor-pointer items-center justify-center rounded-full border border-zinc-300 bg-white px-5 py-3 text-sm font-bold text-[#0B0B0D] hover:bg-zinc-50 disabled:opacity-60"
                >
                  Simulate Decline
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
