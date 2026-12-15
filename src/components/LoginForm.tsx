"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, LogIn } from "lucide-react";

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

      const dest =
        nextPath ||
        (data.user?.role === "ADMIN" ? "/admin" : "/explore");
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
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Sign in to SanPark</h1>
        <p className="mt-1 text-base text-slate-600">
          Log in to reserve parking slots and view your digital passes.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-slate-700">
              Email address
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder="you@example.com"
              className="min-h-[46px] rounded-xl border border-slate-300 px-3.5 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-slate-700">
              Password
            </span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              placeholder="Enter your password"
              className="min-h-[46px] rounded-xl border border-slate-300 px-3.5 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </label>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-base font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            <span>{submitting ? "Signing in..." : "Sign in"}</span>
          </button>
        </form>

        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
            Quick Demo Accounts (Prototype Testing)
          </p>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setEmail("driver@sanpark.ph");
                setPassword("Driver123!");
                submitCredentials("driver@sanpark.ph", "Driver123!");
              }}
              className="min-h-[44px] cursor-pointer rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:border-teal-700 hover:text-teal-800"
            >
              Demo Driver
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setEmail("admin@sanpark.ph");
                setPassword("Admin123!");
                submitCredentials("admin@sanpark.ph", "Admin123!");
              }}
              className="min-h-[44px] cursor-pointer rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:border-teal-700 hover:text-teal-800"
            >
              Demo Admin
            </button>
          </div>
          <p className="mt-2.5 text-xs text-slate-500">
            Driver: driver@sanpark.ph / Driver123! · Admin: admin@sanpark.ph / Admin123!
          </p>
        </div>

        <p className="mt-6 text-center text-sm text-slate-600">
          Don&apos;t have an account yet?{" "}
          <Link
            href="/register"
            className="font-semibold text-teal-700 hover:text-teal-800"
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
