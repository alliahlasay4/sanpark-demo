"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  FlaskConical,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from "lucide-react";

interface SettingsClientProps {
  currentEmail: string;
  userName: string;
  userPhone?: string;
  userRole?: "DRIVER" | "HOST" | "ADMIN";
}

export function SettingsClient({
  currentEmail,
  userName,
  userPhone = "",
  userRole = "DRIVER",
}: SettingsClientProps) {
  const router = useRouter();

  // Contact details state (for Host & Admin accounts who don't use /profile)
  const [name, setName] = useState(userName);
  const [phone, setPhone] = useState(userPhone);
  const [savingContact, setSavingContact] = useState(false);
  const [contactMessage, setContactMessage] = useState<string | null>(null);
  const [contactError, setContactError] = useState<string | null>(null);

  // Prototype email change state (non-functional)
  const [prototypeEmail, setPrototypeEmail] = useState(currentEmail);
  const [emailNotice, setEmailNotice] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  // Functional password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  async function handleContactSubmit(e: React.FormEvent) {
    e.preventDefault();
    setContactError(null);
    setContactMessage(null);
    setSavingContact(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), phone: phone.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setContactError(data.error || "Could not update contact details.");
        return;
      }
      setContactMessage("Contact details saved.");
      router.refresh();
    } catch {
      setContactError("Network error while saving contact details.");
    } finally {
      setSavingContact(false);
    }
  }

  function handlePrototypeEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setEmailError(null);
    setEmailNotice(null);

    const trimmed = prototypeEmail.trim().toLowerCase();
    if (!trimmed || !trimmed.includes("@")) {
      setEmailError("Please enter a valid email address.");
      return;
    }

    setEmailNotice(
      `Prototype preview: Email change to "${trimmed}" is simulated for testing only and was not saved.`,
    );
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordMessage(null);

    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch("/api/settings/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPasswordError(data.error || "Could not update password.");
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage("Password updated successfully.");
    } catch {
      setPasswordError("Network error while updating password.");
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0B0B0D]">
          Account Settings
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Manage your login email preview and update your account password.
        </p>
      </div>

      {/* Dark Security Summary Banner */}
      <div className="mt-6 flex flex-col justify-between gap-4 rounded-3xl bg-[#0B0B0D] p-6 text-white shadow-lg sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#FE181A] font-display text-2xl font-extrabold text-white shadow-[0_6px_18px_rgba(254,24,26,0.4)]">
            {userName.trim().slice(0, 1).toUpperCase() || "D"}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate font-display text-xl font-extrabold text-white">
                {userName}
              </p>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-400/30">
                <ShieldCheck className="h-3 w-3" />
                Account Active
              </span>
            </div>
            <p className="mt-0.5 truncate text-sm text-zinc-400">
              {currentEmail}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/8 px-4 py-2.5 text-xs text-zinc-300">
          <Lock className="h-4 w-4 shrink-0 text-[#FE181A]" />
          <span>Password-protected session</span>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {userRole !== "DRIVER" && (
          <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-xs lg:col-span-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F1] text-[#FE181A]">
                <User className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#0B0B0D]">
                  Contact Details ({userRole === "HOST" ? "Host" : "Admin"})
                </h2>
                <p className="text-xs text-zinc-500">
                  Update your display name and phone number.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleContactSubmit}
              className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3"
            >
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
                    minLength={2}
                    className="w-full bg-transparent text-sm text-[#0B0B0D] focus:outline-none"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Mobile number
                </span>
                <div className="flex min-h-[48px] items-center gap-2.5 rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3.5 focus-within:border-[#FE181A] focus-within:bg-white">
                  <Phone className="h-4 w-4 shrink-0 text-zinc-400" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0917 000 0000"
                    className="w-full bg-transparent text-sm text-[#0B0B0D] placeholder:text-zinc-400 focus:outline-none"
                  />
                </div>
              </label>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={savingContact}
                  className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-full bg-[#0B0B0D] px-5 py-2 text-sm font-bold text-white transition hover:bg-zinc-800 disabled:opacity-60"
                >
                  {savingContact ? "Saving..." : "Save Contact Details"}
                </button>
              </div>
            </form>

            {contactError && (
              <div className="mt-3 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{contactError}</span>
              </div>
            )}
            {contactMessage && (
              <div className="mt-3 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{contactMessage}</span>
              </div>
            )}
          </section>
        )}

        {/* Change Email (Prototype Only) */}
        <section className="flex flex-col rounded-3xl border border-zinc-200 bg-white p-6 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F1] text-[#FE181A]">
                <Mail className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#0B0B0D]">
                  Email Address
                </h2>
                <p className="text-xs text-zinc-500">
                  Signed in as{" "}
                  <span className="font-semibold text-[#0B0B0D]">
                    {currentEmail}
                  </span>
                </p>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
              <FlaskConical className="h-3 w-3" />
              Prototype Only
            </span>
          </div>

          <form
            onSubmit={handlePrototypeEmailSubmit}
            className="mt-5 flex flex-1 flex-col justify-between gap-4"
          >
            <div className="space-y-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  New email address
                </span>
                <div className="flex min-h-[48px] items-center gap-2.5 rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3.5 focus-within:border-[#FE181A] focus-within:bg-white">
                  <Mail className="h-4 w-4 shrink-0 text-zinc-400" />
                  <input
                    type="email"
                    value={prototypeEmail}
                    onChange={(e) => setPrototypeEmail(e.target.value)}
                    required
                    placeholder="new-email@example.com"
                    className="w-full bg-transparent text-sm text-[#0B0B0D] focus:outline-none"
                  />
                </div>
              </label>

              <p className="rounded-2xl border border-zinc-200/80 bg-[#F5F5F7] px-3.5 py-3 text-xs leading-relaxed text-zinc-600">
                Email updates are simulated here for prototype testing. Your active sign-in email will remain{" "}
                <span className="font-semibold text-[#0B0B0D]">
                  {currentEmail}
                </span>
                .
              </p>

              {emailError && (
                <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{emailError}</span>
                </div>
              )}

              {emailNotice && (
                <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
                  <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <span>{emailNotice}</span>
                </div>
              )}
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center rounded-full bg-[#0B0B0D] px-5 py-2 text-sm font-bold text-white transition hover:bg-zinc-800"
            >
              Test Email Change (Prototype)
            </button>
          </form>
        </section>

        {/* Change Password (Functional) */}
        <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F1] text-[#FE181A]">
                <KeyRound className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#0B0B0D]">
                  Change Password
                </h2>
                <p className="text-xs text-zinc-500">
                  Minimum 6 characters required.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowPasswords((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-zinc-200 bg-[#F5F5F7] px-3 py-1.5 text-xs font-bold text-zinc-700 transition hover:border-zinc-300"
            >
              {showPasswords ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  <span>Hide</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  <span>Show</span>
                </>
              )}
            </button>
          </div>

          <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Current password
              </span>
              <div className="flex min-h-[48px] items-center gap-2.5 rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3.5 focus-within:border-[#FE181A] focus-within:bg-white">
                <Lock className="h-4 w-4 shrink-0 text-zinc-400" />
                <input
                  type={showPasswords ? "text" : "password"}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  placeholder="Enter current password"
                  className="w-full bg-transparent text-sm text-[#0B0B0D] placeholder:text-zinc-400 focus:outline-none"
                />
              </div>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                New password
              </span>
              <div className="flex min-h-[48px] items-center gap-2.5 rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3.5 focus-within:border-[#FE181A] focus-within:bg-white">
                <Lock className="h-4 w-4 shrink-0 text-zinc-400" />
                <input
                  type={showPasswords ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="At least 6 characters"
                  className="w-full bg-transparent text-sm text-[#0B0B0D] placeholder:text-zinc-400 focus:outline-none"
                />
              </div>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Confirm new password
              </span>
              <div className="flex min-h-[48px] items-center gap-2.5 rounded-2xl border border-zinc-200 bg-[#F5F5F7] px-3.5 focus-within:border-[#FE181A] focus-within:bg-white">
                <Lock className="h-4 w-4 shrink-0 text-zinc-400" />
                <input
                  type={showPasswords ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="Re-enter new password"
                  className="w-full bg-transparent text-sm text-[#0B0B0D] placeholder:text-zinc-400 focus:outline-none"
                />
              </div>
            </label>

            {passwordError && (
              <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{passwordError}</span>
              </div>
            )}

            {passwordMessage && (
              <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{passwordMessage}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={savingPassword}
              className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center rounded-full bg-[#FE181A] px-5 py-2 text-sm font-bold text-white shadow-[0_6px_18px_rgba(254,24,26,0.28)] transition hover:bg-[#D91012] disabled:opacity-60"
            >
              {savingPassword ? "Updating password..." : "Update Password"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
