"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Car,
  CheckCircle2,
  Lock,
  Mail,
  Phone,
  User,
  UserPlus,
} from "lucide-react";

export function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [defaultPlateNumber, setDefaultPlateNumber] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          defaultPlateNumber,
          password,
        }),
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
            Create your driver pass account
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
            One account for every{" "}
            <span className="text-[#FE181A]">partner garage.</span>
          </h2>
          <p className="mt-3 text-base text-zinc-300">
            Save your default plate number for 2-tap bookings and keep all your active countdown passes organized.
          </p>

          <ul className="mt-6 space-y-3 text-sm font-medium text-zinc-200">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FE181A]" />
              <span>Save default vehicle plate number</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FE181A]" />
              <span>Pay seamlessly with GCash, Maya, QR Ph, or Card</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FE181A]" />
              <span>Live session timer and printable QR pass</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Right Column / Mobile Curved Sheet Form */}
      <div className="relative -mt-8 flex flex-1 items-center justify-center rounded-t-[32px] bg-white px-5 pb-12 pt-8 sm:px-8 lg:mt-0 lg:rounded-none lg:bg-[#F5F5F7] lg:p-12">
        <div className="w-full max-w-md lg:rounded-3xl lg:border lg:border-zinc-200 lg:bg-white lg:p-8 lg:shadow-xl">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B0B0D]">
            Create your SanPark account
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Save your vehicle plate number and keep all your parking passes in one place.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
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
                  autoComplete="name"
                  placeholder="Juan Dela Cruz"
                  className="w-full bg-transparent text-base text-[#0B0B0D] placeholder:text-zinc-400 focus:outline-none"
                />
              </div>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Email address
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
                  className="w-full bg-transparent text-base text-[#0B0B0D] placeholder:text-zinc-400 focus:outline-none"
                />
              </div>
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Plate (optional)
                </span>
                <div className="flex min-h-[48px] items-center gap-2 rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3 focus-within:border-[#FE181A] focus-within:bg-white">
                  <Car className="h-4 w-4 shrink-0 text-zinc-400" />
                  <input
                    type="text"
                    value={defaultPlateNumber}
                    onChange={(e) =>
                      setDefaultPlateNumber(e.target.value.toUpperCase())
                    }
                    placeholder="NAA 4821"
                    className="w-full bg-transparent font-mono text-sm font-bold uppercase text-[#0B0B0D] placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-zinc-400 focus:outline-none"
                  />
                </div>
              </label>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Password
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
