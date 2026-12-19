"use client";

import { useEffect, useState } from "react";

const SPLASH_KEY = "sanpark_splash_seen";
const SPLASH_DURATION_MS = 1300;

export function SplashScreen() {
  const [removed, setRemoved] = useState(false);

  useEffect(() => {
    // Only trust the pre-paint .splash-skip class set in RootLayout's <head> script.
    // Checking sessionStorage directly here would immediately hide the splash on
    // React Strict Mode's second dev-mode effect mount.
    if (document.documentElement.classList.contains("splash-skip")) {
      const id = window.setTimeout(() => setRemoved(true), 0);
      return () => window.clearTimeout(id);
    }

    try {
      window.sessionStorage.setItem(SPLASH_KEY, "1");
    } catch {
      // sessionStorage may be blocked in strict privacy contexts
    }

    const timer = window.setTimeout(() => {
      setRemoved(true);
    }, SPLASH_DURATION_MS);

    return () => window.clearTimeout(timer);
  }, []);

  if (removed) return null;

  return (
    <div
      id="sanpark-splash"
      aria-hidden="true"
      className="no-print fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-black"
    >
      <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#FE181A]/20 blur-3xl sm:h-96 sm:w-96" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-[#FE181A]/15 blur-3xl sm:h-96 sm:w-96" />
      <img
        id="sanpark-splash-logo"
        src="/images/sanpark-logo.png"
        alt=""
        className="relative z-10 h-auto w-[min(78vw,360px)] select-none object-contain mix-blend-screen"
        draggable={false}
      />
    </div>
  );
}
