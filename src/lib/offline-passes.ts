"use client";

import QRCode from "qrcode";

export interface OfflinePassSnapshot {
  id: string;
  referenceCode: string;
  plateNumber: string;
  vehicleType: string;
  status: string;
  startTime: string;
  endTime: string | null;
  isOpenTime?: boolean;
  establishmentName: string;
  establishmentArea: string;
  establishmentAddress?: string;
  qrDataUrl: string;
  updatedAt: string;
}

export interface SyncablePassInput {
  id: string;
  referenceCode: string;
  plateNumber: string;
  vehicleType: string;
  status: string;
  startTime: string;
  endTime: string | null;
  isOpenTime?: boolean;
  establishmentName: string;
  establishmentArea: string;
  establishmentAddress?: string;
  qrDataUrl?: string;
}

const STORAGE_KEY = "sanpark:offline-passes:v1";
const WARMED_SESSION_KEY = "sanpark:warmed-passes:v1";
const STALE_AFTER_END_MS = 12 * 60 * 60 * 1000; // keep for 12h after scheduled end

function isEligiblePassStatus(status: string): boolean {
  return status === "CONFIRMED" || status === "CHECKED_IN";
}

function isStillRelevant(pass: { status: string; endTime: string | null }): boolean {
  if (!isEligiblePassStatus(pass.status)) return false;
  if (!pass.endTime) return true;
  return new Date(pass.endTime).getTime() + STALE_AFTER_END_MS > Date.now();
}

export async function buildPassQrDataUrl(pass: {
  referenceCode: string;
  plateNumber: string;
  establishmentName: string;
}): Promise<string> {
  return QRCode.toDataURL(
    JSON.stringify({
      ref: pass.referenceCode,
      plate: pass.plateNumber,
      lot: pass.establishmentName,
    }),
    { width: 260, margin: 1 },
  );
}

export function readOfflinePasses(): OfflinePassSnapshot[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is OfflinePassSnapshot =>
        item &&
        typeof item.id === "string" &&
        typeof item.referenceCode === "string" &&
        typeof item.plateNumber === "string" &&
        typeof item.qrDataUrl === "string" &&
        isStillRelevant(item),
    );
  } catch {
    return [];
  }
}

function writeOfflinePasses(passes: OfflinePassSnapshot[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(passes.slice(0, 10)));
  } catch {
    // Ignore storage quota errors
  }
}

function warmServiceWorkerPassRoutes(ids: string[]): void {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (!navigator.onLine) return;

  try {
    const alreadyWarmedRaw = window.sessionStorage.getItem(WARMED_SESSION_KEY);
    const alreadyWarmed = new Set<string>(
      alreadyWarmedRaw ? (JSON.parse(alreadyWarmedRaw) as string[]) : [],
    );

    const urlsToWarm: string[] = [];
    if (!alreadyWarmed.has("/bookings")) {
      urlsToWarm.push("/bookings");
      alreadyWarmed.add("/bookings");
    }

    for (const id of ids.slice(0, 6)) {
      const route = `/bookings/${id}`;
      if (!alreadyWarmed.has(route)) {
        urlsToWarm.push(route);
        alreadyWarmed.add(route);
      }
    }

    if (urlsToWarm.length === 0) return;

    window.sessionStorage.setItem(
      WARMED_SESSION_KEY,
      JSON.stringify(Array.from(alreadyWarmed)),
    );

    navigator.serviceWorker.ready
      .then((reg) => {
        reg.active?.postMessage({
          type: "WARM_PASS_ROUTES",
          urls: urlsToWarm,
        });
      })
      .catch(() => {});
  } catch {
    // Ignore sessionStorage errors
  }
}

export async function upsertOfflinePass(input: SyncablePassInput): Promise<void> {
  if (typeof window === "undefined") return;
  const existing = readOfflinePasses();

  if (!isStillRelevant(input)) {
    writeOfflinePasses(existing.filter((p) => p.id !== input.id));
    return;
  }

  const qrDataUrl =
    input.qrDataUrl ||
    existing.find((p) => p.id === input.id)?.qrDataUrl ||
    (await buildPassQrDataUrl(input));

  const snapshot: OfflinePassSnapshot = {
    id: input.id,
    referenceCode: input.referenceCode,
    plateNumber: input.plateNumber,
    vehicleType: input.vehicleType,
    status: input.status,
    startTime: input.startTime,
    endTime: input.endTime,
    isOpenTime: input.isOpenTime,
    establishmentName: input.establishmentName,
    establishmentArea: input.establishmentArea,
    establishmentAddress: input.establishmentAddress,
    qrDataUrl,
    updatedAt: new Date().toISOString(),
  };

  const next = [snapshot, ...existing.filter((p) => p.id !== input.id)];
  writeOfflinePasses(next);
  warmServiceWorkerPassRoutes([input.id]);
}

export async function syncOfflinePassesFromList(
  inputs: SyncablePassInput[],
  options?: { authoritative?: boolean },
): Promise<void> {
  if (typeof window === "undefined") return;
  const existingById = new Map(readOfflinePasses().map((p) => [p.id, p]));
  const eligible = inputs.filter(isStillRelevant).slice(0, 10);

  const built: OfflinePassSnapshot[] = await Promise.all(
    eligible.map(async (item) => {
      const prev = existingById.get(item.id);
      const qrDataUrl =
        item.qrDataUrl || prev?.qrDataUrl || (await buildPassQrDataUrl(item));

      return {
        id: item.id,
        referenceCode: item.referenceCode,
        plateNumber: item.plateNumber,
        vehicleType: item.vehicleType,
        status: item.status,
        startTime: item.startTime,
        endTime: item.endTime,
        isOpenTime: item.isOpenTime ?? prev?.isOpenTime,
        establishmentName: item.establishmentName,
        establishmentArea: item.establishmentArea,
        establishmentAddress:
          item.establishmentAddress ?? prev?.establishmentAddress,
        qrDataUrl,
        updatedAt: new Date().toISOString(),
      };
    }),
  );

  if (options?.authoritative) {
    writeOfflinePasses(built);
  } else {
    const incomingIds = new Set(built.map((b) => b.id));
    const merged = [
      ...built,
      ...Array.from(existingById.values()).filter((p) => !incomingIds.has(p.id)),
    ];
    writeOfflinePasses(merged);
  }

  if (built.length > 0) {
    warmServiceWorkerPassRoutes(built.map((b) => b.id));
  }
}

export function clearOfflinePasses(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.sessionStorage.removeItem(WARMED_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.ready
      .then((reg) => {
        reg.active?.postMessage({ type: "CLEAR_USER_CACHE" });
      })
      .catch(() => {});
  }
}
