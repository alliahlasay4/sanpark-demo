"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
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
    cancelledFlag ? "Payment was cancelled before completion. You can try again below." : null,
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
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-md sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold uppercase tracking-wide text-amber-900">
              Test Mode Payment Gateway
            </span>
            <span className="text-sm font-semibold text-slate-500">
              Ref: {booking.referenceCode}
            </span>
          </div>
          {!expired && (
            <span className="text-sm font-semibold text-teal-800">
              Slot held for {mins}:{String(secs).padStart(2, "0")}
            </span>
          )}
        </div>

        <h1 className="mt-5 text-2xl font-bold text-slate-900">
          Complete your parking payment
        </h1>
        <p className="mt-1 text-base text-slate-600">
          No real money is charged in Test Mode. Approving confirms your slot and generates your QR parking pass.
        </p>

        {/* Summary Box */}
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-slate-600">Parking Lot</span>
            <span className="font-semibold text-slate-900 text-right">
              {booking.establishment.name}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-600">Schedule</span>
            <span className="font-semibold text-slate-900 text-right">
              {formatTimeRange(booking.startTime, booking.endTime)}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-600">Vehicle & Plate</span>
            <span className="font-semibold text-slate-900">
              {booking.vehicleType} · {booking.plateNumber}
            </span>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-lg font-bold text-slate-900">
            <span>Total Amount</span>
            <span>{formatPeso(booking.totalAmount)}</span>
          </div>
        </div>

        {expired ? (
          <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-5 text-center">
            <p className="font-bold text-rose-900">
              This 10-minute slot hold has expired.
            </p>
            <p className="mt-1 text-sm text-rose-800">
              Please select your time slot again to check current availability.
            </p>
            <Link
              href={`/parking/${booking.establishment.slug}`}
              className="mt-4 inline-flex min-h-[44px] items-center rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Return to {booking.establishment.name}
            </Link>
          </div>
        ) : booking.payment?.provider === "PAYMONGO" &&
          booking.payment.checkoutUrl?.startsWith("http") ? (
          <div className="mt-6 space-y-4">
            <a
              href={booking.payment.checkoutUrl}
              className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-base font-semibold text-white hover:bg-teal-800"
            >
              <Lock className="h-4 w-4" />
              <span>Proceed to PayMongo Test Checkout ({formatPeso(booking.totalAmount)})</span>
            </a>
          </div>
        ) : (
          <>
            <div className="mt-6">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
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
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                        active
                          ? "border-teal-700 bg-teal-50 ring-2 ring-teal-700/20"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <Icon
                        className={`mt-0.5 h-5 w-5 shrink-0 ${
                          active ? "text-teal-700" : "text-slate-500"
                        }`}
                      />
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {m.label}
                        </p>
                        <p className="text-xs text-slate-500">{m.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                disabled={processing}
                onClick={() => handleTestPayment("APPROVE")}
                className="inline-flex min-h-[50px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-base font-semibold text-white shadow-sm hover:bg-teal-800 disabled:opacity-60"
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
                className="inline-flex min-h-[50px] cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Simulate Failed Payment
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
