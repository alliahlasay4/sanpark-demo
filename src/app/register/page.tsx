"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, UserPlus } from "lucide-react";

export default function RegisterPage() {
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
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 text-slate-900">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-lg font-bold text-white">
              P
            </span>
            <span className="text-lg font-bold">SanPark</span>
          </Link>
          <Link
            href="/login"
            className="text-sm font-semibold text-teal-700 hover:text-teal-800"
          >
            Already have an account? Log in
          </Link>
        </div>
      </header>

      <main className="flex-1 px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-bold text-slate-900">
            Create your SanPark account
          </h1>
          <p className="mt-1 text-base text-slate-600">
            Save your vehicle plate number and keep all your parking passes in one place.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-slate-700">
                Full name
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="Juan Dela Cruz"
                className="min-h-[46px] rounded-xl border border-slate-300 px-3.5 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-slate-700">
                Email address
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@example.com"
                className="min-h-[46px] rounded-xl border border-slate-300 px-3.5 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold text-slate-700">
                  Mobile number (optional)
                </span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0917 000 0000"
                  className="min-h-[46px] rounded-xl border border-slate-300 px-3.5 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold text-slate-700">
                  Plate number (optional)
                </span>
                <input
                  type="text"
                  value={defaultPlateNumber}
                  onChange={(e) =>
                    setDefaultPlateNumber(e.target.value.toUpperCase())
                  }
                  placeholder="NAA 4821"
                  className="min-h-[46px] rounded-xl border border-slate-300 px-3.5 text-base uppercase text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-slate-700">
                Password
              </span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                placeholder="At least 6 characters"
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
              <UserPlus className="h-4 w-4" />
              <span>{submitting ? "Creating account..." : "Create Account"}</span>
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Already registered?{" "}
            <Link
              href="/login"
              className="font-semibold text-teal-700 hover:text-teal-800"
            >
              Sign in here
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
