"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  CreditCard,
  MapPin,
  Plus,
  QrCode,
  Receipt,
  Smartphone,
  Wallet,
} from "lucide-react";
import { formatPeso } from "@/lib/format";

export interface WalletTx {
  id: string;
  type: "TOP_UP" | "BOOKING_PAYMENT" | "REFUND";
  amount: number;
  balanceAfter: number;
  description: string;
  referenceCode: string | null;
  createdAt: string;
}

interface WalletClientProps {
  initialBalance: number;
  initialTransactions: WalletTx[];
}

const PRESET_AMOUNTS = [100, 200, 500, 1000, 2000];

const CHANNELS = [
  { id: "GCASH" as const, label: "GCash", icon: Smartphone },
  { id: "MAYA" as const, label: "Maya", icon: Smartphone },
  { id: "QRPH" as const, label: "QR Ph", icon: QrCode },
  { id: "CARD" as const, label: "Card", icon: CreditCard },
];

export function WalletClient({
  initialBalance,
  initialTransactions,
}: WalletClientProps) {
  const router = useRouter();
  const [balance, setBalance] = useState(initialBalance);
  const [transactions, setTransactions] =
    useState<WalletTx[]>(initialTransactions);
  const [filter, setFilter] = useState<"ALL" | "TOP_UP" | "BOOKING_PAYMENT">(
    "ALL",
  );
  const [amountInput, setAmountInput] = useState("500");
  const [channel, setChannel] = useState<"GCASH" | "MAYA" | "QRPH" | "CARD">(
    "GCASH",
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const parsedAmount = Number(amountInput);
  const isValidAmount =
    Number.isInteger(parsedAmount) &&
    parsedAmount >= 50 &&
    parsedAmount <= 50000;

  const { totalTopUps, totalSpent } = useMemo(() => {
    let topUps = 0;
    let spent = 0;
    for (const tx of transactions) {
      if (tx.amount > 0) topUps += tx.amount;
      else spent += Math.abs(tx.amount);
    }
    return { totalTopUps: topUps, totalSpent: spent };
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    if (filter === "ALL") return transactions;
    if (filter === "TOP_UP") {
      return transactions.filter((t) => t.amount > 0);
    }
    return transactions.filter((t) => t.amount < 0);
  }, [transactions, filter]);

  async function handleTopUp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!isValidAmount) {
      setError("Please enter a whole peso amount between ₱50 and ₱50,000.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/wallet/topup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: parsedAmount,
          channel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Top-up failed.");
        return;
      }

      setBalance(data.walletBalance);
      setTransactions((prev) => [data.transaction, ...prev]);
      setSuccess(
        `Added ${formatPeso(parsedAmount)} to your SanPark Wallet.`,
      );
      router.refresh();
    } catch {
      setError("Network error while topping up.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0B0B0D]">
            SanPark Wallet
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Top up once and pay for parking slots in one tap without leaving checkout.
          </p>
        </div>

        <Link
          href="/explore"
          className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-full bg-[#0B0B0D] px-5 py-2 text-sm font-bold text-white transition hover:bg-zinc-800"
        >
          <MapPin className="h-4 w-4 text-[#FE181A]" />
          <span>Find Parking</span>
        </Link>
      </div>

      {/* Dark Wallet Hero Banner */}
      <div className="mt-6 flex flex-col justify-between gap-6 rounded-3xl bg-[#0B0B0D] p-6 text-white shadow-lg sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-[#FE181A]" />
            <span className="text-xs font-bold uppercase tracking-widest text-zinc-400">
              Available Balance
            </span>
            <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-400/30">
              Instant Checkout Ready
            </span>
          </div>
          <p className="mt-2 font-mono text-4xl font-extrabold tabular-nums tracking-tight text-white">
            {formatPeso(balance)}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          <div className="rounded-2xl border border-white/10 bg-white/6 px-3.5 py-2.5">
            <p className="text-[11px] font-semibold text-zinc-400">Top-ups</p>
            <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-emerald-300">
              {formatPeso(totalTopUps)}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/6 px-3.5 py-2.5">
            <p className="text-[11px] font-semibold text-zinc-400">Spent</p>
            <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-white">
              {formatPeso(totalSpent)}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/6 px-3.5 py-2.5">
            <p className="text-[11px] font-semibold text-zinc-400">Activity</p>
            <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-white">
              {transactions.length}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Top-Up Card */}
        <div className="lg:col-span-5">
          <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F1] text-[#FE181A]">
                <Plus className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#0B0B0D]">
                  Top Up Wallet
                </h2>
                <p className="text-xs text-zinc-500">
                  Choose an amount and funding method.
                </p>
              </div>
            </div>

            <form onSubmit={handleTopUp} className="mt-5 space-y-4">
              <div>
                <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Quick Amounts
                </span>
                <div className="flex flex-wrap gap-2">
                  {PRESET_AMOUNTS.map((amt) => {
                    const active = Number(amountInput) === amt;
                    return (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setAmountInput(String(amt))}
                        className={`cursor-pointer rounded-full border px-3.5 py-2 font-mono text-xs font-bold tabular-nums transition ${
                          active
                            ? "border-[#FE181A] bg-[#FE181A] text-white shadow-xs"
                            : "border-zinc-200 bg-[#F5F5F7] text-[#0B0B0D] hover:border-zinc-400"
                        }`}
                      >
                        {formatPeso(amt)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Custom Amount (₱50 – ₱50,000)
                </span>
                <div className="flex min-h-[48px] items-center gap-2 rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3.5 focus-within:border-[#FE181A] focus-within:bg-white">
                  <span className="font-mono text-base font-bold text-zinc-500">
                    ₱
                  </span>
                  <input
                    type="number"
                    min={50}
                    max={50000}
                    step={1}
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    required
                    className="w-full bg-transparent font-mono text-base font-bold text-[#0B0B0D] focus:outline-none"
                  />
                </div>
              </label>

              <div>
                <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Top-Up Channel
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {CHANNELS.map((c) => {
                    const Icon = c.icon;
                    const active = channel === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setChannel(c.id)}
                        className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-2xl border px-3 text-xs font-bold transition ${
                          active
                            ? "border-[#FE181A] bg-[#FFF1F1]/70 text-[#D91012]"
                            : "border-zinc-200 bg-[#F5F5F7] text-zinc-700 hover:border-zinc-300"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{c.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {success && (
                <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{success}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !isValidAmount}
                className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#FE181A] px-5 py-2.5 text-sm font-bold text-white shadow-[0_6px_18px_rgba(254,24,26,0.3)] transition hover:bg-[#D91012] disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                <span>
                  {submitting
                    ? "Topping up..."
                    : isValidAmount
                      ? `Top Up ${formatPeso(parsedAmount)}`
                      : "Enter valid amount"}
                </span>
              </button>
            </form>
          </section>
        </div>

        {/* Right: Transaction History */}
        <div className="lg:col-span-7">
          <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-xs">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F1] text-[#FE181A]">
                  <Receipt className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B0B0D]">
                    Transaction History
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Recent wallet top-ups and parking payments.
                  </p>
                </div>
              </div>

              <div className="inline-flex self-start rounded-full border border-zinc-200 bg-[#F5F5F7] p-0.5 text-xs font-bold">
                {(
                  [
                    { id: "ALL", label: "All" },
                    { id: "TOP_UP", label: "Top-Ups" },
                    { id: "BOOKING_PAYMENT", label: "Payments" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`cursor-pointer rounded-full px-3 py-1.5 transition ${
                      filter === tab.id
                        ? "bg-[#0B0B0D] text-white"
                        : "text-zinc-600 hover:text-[#0B0B0D]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredTransactions.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-zinc-200 bg-[#F5F5F7] p-10 text-center">
                <Wallet className="mx-auto h-8 w-8 text-zinc-400" />
                <p className="mt-2 text-sm font-semibold text-[#0B0B0D]">
                  {transactions.length === 0
                    ? "No wallet activity yet"
                    : "No matching transactions"}
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  {transactions.length === 0
                    ? "Top up your wallet on the left to start paying on the go."
                    : "Try switching the filter above."}
                </p>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-zinc-100">
                {filteredTransactions.map((tx) => {
                  const isCredit = tx.amount > 0;
                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-3 py-3.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            isCredit
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-zinc-100 text-[#0B0B0D]"
                          }`}
                        >
                          {isCredit ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#0B0B0D]">
                            {tx.description}
                          </p>
                          <p className="text-xs text-zinc-500">
                            {new Date(tx.createdAt).toLocaleString("en-PH", {
                              month: "short",
                              day: "numeric",
                              hour: "numeric",
                              minute: "2-digit",
                            })}
                            {tx.referenceCode ? ` · ${tx.referenceCode}` : ""}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p
                          className={`font-mono text-sm font-bold tabular-nums ${
                            isCredit ? "text-emerald-700" : "text-[#0B0B0D]"
                          }`}
                        >
                          {isCredit ? "+" : "-"}
                          {formatPeso(Math.abs(tx.amount))}
                        </p>
                        <p className="font-mono text-[11px] text-zinc-400 tabular-nums">
                          Bal: {formatPeso(tx.balanceAfter)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
