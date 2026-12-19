"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Lock, LogIn, Mail } from "lucide-react";

export function LoginForm({ nextPath }: { nextPath: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitCredentials(targetEmail: string, targetPassword: string) {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: targetEmail,
          password: targetPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        setSubmitting(false);
        return;
      }

      const role = data.user?.role as "DRIVER" | "HOST" | "ADMIN" | undefined;
      const driverOnlyPaths = ["/bookings", "/wallet", "/profile", "/checkout"];
      const isDriverOnlyNext = driverOnlyPaths.some(
        (prefix) => nextPath === prefix || nextPath.startsWith(`${prefix}/`),
      );

      let dest = nextPath;
      if (!dest) {
        dest = role === "ADMIN" ? "/admin" : role === "HOST" ? "/host" : "/";
      } else if (role === "HOST" && (isDriverOnlyNext || dest.startsWith("/admin"))) {
        dest = "/host";
      } else if (role === "ADMIN" && (isDriverOnlyNext || dest.startsWith("/host"))) {
        dest = "/admin";
      } else if (role === "DRIVER" && (dest.startsWith("/host") || dest.startsWith("/admin"))) {
        dest = "/";
      }

      router.push(dest);
      router.refresh();
    } catch {
      setError("Network error while signing in.");
      setSubmitting(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitCredentials(email, password);
  }

  return (
    <div className="flex flex-1 flex-col lg:grid lg:grid-cols-2">
      {/* Mobile Curved Dark Automotive Hero (< lg) */}
      <div className="relative h-56 w-full overflow-hidden bg-[#0B0B0D] lg:hidden">
        <img
          src="/images/auth-hero.webp"
          alt="SanPark dark garage showcase"
          className="h-full w-full object-cover object-center opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0D] via-[#0B0B0D]/35 to-transparent" />
        <div className="absolute bottom-11 left-6 right-6">
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#FE181A]">
            Philippines Parking Network
          </p>
          <p className="mt-0.5 font-display text-xl font-extrabold text-white">
            Welcome back to SanPark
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
            Philippines Partner Lots
          </span>
        </div>

        <div className="relative z-10 max-w-lg">
          <h2 className="font-display text-4xl font-extrabold leading-tight tracking-tight text-white">
            Reserve parking in seconds across the{" "}
            <span className="text-[#FE181A]">Philippines.</span>
          </h2>
          <p className="mt-3 text-base text-zinc-300">
            Lock verified slots upfront, track live countdown timers, and breeze past entrance gates with your QR digital pass.
          </p>

          <ul className="mt-6 space-y-3 text-sm font-medium text-zinc-200">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FE181A]" />
              <span>Real-time slot availability for cars & motorcycles</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FE181A]" />
              <span>Upfront hourly rates with zero hidden fees</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FE181A]" />
              <span>Instant digital pass & QR gate verification</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Right Column / Mobile Curved Sheet Form */}
      <div className="relative -mt-8 flex flex-1 items-center justify-center rounded-t-[32px] bg-white px-5 pb-12 pt-8 sm:px-8 lg:mt-0 lg:rounded-none lg:bg-[#F5F5F7] lg:p-12">
        <div className="w-full max-w-md lg:rounded-3xl lg:border lg:border-zinc-200 lg:bg-white lg:p-8 lg:shadow-xl">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B0B0D]">
            Sign in to SanPark
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Log in to reserve parking slots and view your digital passes.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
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
                  autoComplete="current-password"
                  placeholder="Enter your password"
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
              <LogIn className="h-4 w-4" />
              <span>{submitting ? "Signing in..." : "LOGIN"}</span>
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-zinc-600">
            Don&apos;t have an account yet?{" "}
            <Link
              href="/register"
              className="font-bold text-[#D91012] hover:underline"
            >
              Create an account
            </Link>
          </p>

          <div className="mt-5 flex items-center justify-center gap-3 border-t border-zinc-100 pt-4 text-xs text-zinc-400">
            <span>Quick access:</span>
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setEmail("driver@sanpark.ph");
                setPassword("Driver123!");
                submitCredentials("driver@sanpark.ph", "Driver123!");
              }}
              className="cursor-pointer font-medium text-zinc-500 underline-offset-2 transition hover:text-zinc-800 hover:underline disabled:opacity-50"
            >
              Driver
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setEmail("host@sanpark.ph");
                setPassword("Host123!");
                submitCredentials("host@sanpark.ph", "Host123!");
              }}
              className="cursor-pointer font-medium text-zinc-500 underline-offset-2 transition hover:text-zinc-800 hover:underline disabled:opacity-50"
            >
              Host
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setEmail("admin@sanpark.ph");
                setPassword("Admin123!");
                submitCredentials("admin@sanpark.ph", "Admin123!");
              }}
              className="cursor-pointer font-medium text-zinc-500 underline-offset-2 transition hover:text-zinc-800 hover:underline disabled:opacity-50"
            >
              Admin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
