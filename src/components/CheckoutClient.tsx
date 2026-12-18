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
  Wallet,
} from "lucide-react";
import { formatPeso, formatTimeRange } from "@/lib/format";

interface CheckoutClientProps {
  booking: {
    id: string;
    referenceCode: string;
    plateNumber: string;
    vehicleType: string;
    startTime: string;
    endTime: string | null;
    hours: number;
    isOpenTime?: boolean;
    depositAmount?: number;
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
  walletBalance: number;
}

const METHODS = [
  {
    id: "GCASH" as const,
    label: "GCash",
    desc: "Pay directly with your GCash wallet",
    icon: Smartphone,
  },
  {
    id: "MAYA" as const,
    label: "Maya",
    desc: "Pay with your Maya e-wallet",
    icon: Smartphone,
  },
  {
    id: "QRPH" as const,
    label: "QR Ph",
    desc: "Scan to pay via any QR Ph bank or wallet",
    icon: QrCode,
  },
  {
    id: "CARD" as const,
    label: "Debit / Credit Card",
    desc: "Visa, Mastercard, or JCB",
    icon: CreditCard,
  },
];

export function CheckoutClient({
  booking,
  cancelledFlag,
  walletBalance,
}: CheckoutClientProps) {
  const router = useRouter();
  const canPayWithWallet = walletBalance >= booking.totalAmount;
  const [method, setMethod] = useState<
    "WALLET" | "GCASH" | "MAYA" | "QRPH" | "CARD"
  >(canPayWithWallet ? "WALLET" : "GCASH");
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

  async function handlePayment(action: "APPROVE" | "FAIL") {
    setError(null);
    setProcessing(true);
    try {
      if (method === "WALLET") {
        const walletRes = await fetch("/api/wallet/pay", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bookingId: booking.id }),
        });
        const walletData = await walletRes.json();
        if (!walletRes.ok) {
          setError(walletData.error || "Wallet payment could not be completed.");
          setProcessing(false);
          return;
        }
        router.push(`/bookings/${booking.id}?paid=1`);
        router.refresh();
        return;
      }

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
          "Payment declined. Choose a payment method and try again.",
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
            <p className="font-mono text-sm font-bold text-zinc-300">
              Ref: {booking.referenceCode}
            </p>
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
            Complete your payment to confirm your parking slot and activate your QR gate pass.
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
                This 20-minute slot hold has expired.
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
                  Proceed to PayMongo Checkout ({formatPeso(booking.totalAmount)})
                </span>
              </a>
            </div>
          ) : (
            <>
              <div className="mt-6">
                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Select Payment Method
                </h2>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setMethod("WALLET")}
                    aria-pressed={method === "WALLET"}
                    className={`sm:col-span-2 flex cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 p-3.5 text-left transition ${
                      method === "WALLET"
                        ? "border-[#FE181A] bg-[#FFF1F1]/60"
                        : "border-zinc-200 bg-white hover:border-zinc-300"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <Wallet
                        className={`mt-0.5 h-5 w-5 shrink-0 ${
                          method === "WALLET" ? "text-[#FE181A]" : "text-zinc-500"
                        }`}
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-[#0B0B0D]">
                            SanPark Wallet
                          </p>
                          <span className="rounded-full bg-[#0B0B0D] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                            Instant
                          </span>
                        </div>
                        <p className="text-xs text-zinc-500">
                          Available balance:{" "}
                          <span className="font-mono font-bold text-[#0B0B0D]">
                            {formatPeso(walletBalance)}
                          </span>
                          {!canPayWithWallet && (
                            <span className="ml-1.5 text-rose-700">
                              (Short {formatPeso(booking.totalAmount - walletBalance)})
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    {!canPayWithWallet && (
                      <Link
                        href="/wallet"
                        onClick={(e) => e.stopPropagation()}
                        className="shrink-0 rounded-full border border-[#FE181A] px-3 py-1 text-xs font-bold text-[#D91012] hover:bg-[#FE181A] hover:text-white"
                      >
                        Top up
                      </Link>
                    )}
                  </button>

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
                  disabled={
                    processing || (method === "WALLET" && !canPayWithWallet)
                  }
                  onClick={() => handlePayment("APPROVE")}
                  className="inline-flex min-h-[52px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#FE181A] px-5 py-3 text-base font-bold text-white shadow-[0_6px_20px_rgba(254,24,26,0.35)] transition hover:bg-[#D91012] disabled:opacity-60"
                >
                  <CheckCircle2 className="h-5 w-5" />
                  <span>
                    {processing
                      ? "Confirming payment..."
                      : method === "WALLET"
                        ? canPayWithWallet
                          ? `Pay ${formatPeso(booking.totalAmount)} with Wallet`
                          : "Insufficient Wallet Balance"
                        : `Pay ${formatPeso(booking.totalAmount)}`}
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
