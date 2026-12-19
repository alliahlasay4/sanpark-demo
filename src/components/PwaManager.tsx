"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Download, QrCode, Share, WifiOff, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_STORAGE_KEY = "sanpark:pwa-install-dismissed-at";
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function isDismissedRecently(): boolean {
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
}

export function PwaManager() {
  const pathname = usePathname();
  const [isOffline, setIsOffline] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true);
  const [isIOS, setIsIOS] = useState(false);
  const [dismissed, setDismissed] = useState(true);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      if (process.env.NODE_ENV === "production") {
        navigator.serviceWorker
          .register("/sw.js", { scope: "/", updateViaCache: "none" })
          .catch(() => {});
      } else {
        // Unregister stale service workers in dev so Turbopack chunks and HMR aren't intercepted
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => Promise.all(regs.map((r) => r.unregister())))
          .catch(() => {});
        if ("caches" in window) {
          caches
            .keys()
            .then((keys) =>
              Promise.all(
                keys
                  .filter((key) => key.startsWith("sanpark-"))
                  .map((key) => caches.delete(key)),
              ),
            )
            .catch(() => {});
        }
      }
    }

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);

    const ua = navigator.userAgent;
    const iosDevice =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

    const init = setTimeout(() => {
      setIsOffline(!navigator.onLine);
      setIsStandalone(standalone);
      setIsIOS(iosDevice);
      setDismissed(isDismissedRecently());
    }, 0);

    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      clearTimeout(init);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  function handleDismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
  }

  async function handleInstallClick() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDeferredPrompt(null);
      setIsStandalone(true);
    } else {
      handleDismiss();
    }
  }

  const hideInstallOnRoute =
    pathname.startsWith("/checkout") ||
    pathname.startsWith("/host") ||
    pathname.startsWith("/admin") ||
    pathname === "/offline";

  const showInstallBanner =
    !isStandalone &&
    !dismissed &&
    !hideInstallOnRoute &&
    (deferredPrompt !== null || isIOS);

  return (
    <>
      {isOffline && pathname !== "/offline" && (
        <div
          role="status"
          aria-live="polite"
          className="no-print sticky top-0 z-50 border-b border-white/15 bg-[#0B0B0D] px-4 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] text-xs text-white"
        >
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <span className="flex items-center gap-2 font-medium text-zinc-200">
              <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#FE181A]" />
              <span>You&apos;re offline. Saved QR gate passes remain available.</span>
            </span>
            <a
              href="/offline"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#FE181A] px-3 py-1 font-bold text-white transition hover:bg-[#D91012]"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>Open Passes</span>
            </a>
          </div>
        </div>
      )}

      {showInstallBanner && (
        <aside
          aria-label="Install SanPark app"
          className="no-print fixed inset-x-4 bottom-20 z-30 rounded-2xl border border-white/15 bg-[#0B0B0D] p-4 text-white shadow-2xl md:inset-x-auto md:bottom-6 md:right-6 md:w-96"
        >
          <div className="flex items-start gap-3">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-black ring-1 ring-white/15">
              <img
                src="/images/sanpark-logo.png"
                alt="SanPark"
                className="h-full w-full scale-125 object-contain"
              />
            </div>

            <div className="min-w-0 flex-1">
              <p className="font-display text-sm font-bold text-white">
                Install SanPark
              </p>
              {deferredPrompt ? (
                <p className="mt-0.5 text-xs text-zinc-300">
                  Add to your home screen for one-tap access and offline QR gate passes in underground lots.
                </p>
              ) : (
                <p className="mt-0.5 text-xs text-zinc-300">
                  Tap{" "}
                  <span className="inline-flex items-center gap-0.5 font-semibold text-white">
                    <Share className="inline h-3.5 w-3.5 text-[#FE181A]" /> Share
                  </span>{" "}
                  then <span className="font-semibold text-white">&ldquo;Add to Home Screen&rdquo;</span> for offline QR gate passes.
                </p>
              )}

              {deferredPrompt && (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="mt-3 inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full bg-[#FE181A] px-4 py-1.5 text-xs font-bold text-white shadow-[0_4px_14px_rgba(254,24,26,0.35)] transition hover:bg-[#D91012]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Install App</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss install prompt"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </aside>
      )}
    </>
  );
}
