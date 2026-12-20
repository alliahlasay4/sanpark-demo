export function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString("en-PH")}`;
}

export function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function extractLatLngFromGoogleMapsUrl(
  url: string,
): { lat: number; lng: number } | null {
  const trimmed = url.trim();
  if (!trimmed) return null;

  const patterns = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|ll|destination|query)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
  ];

  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (!match) continue;
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= 4.5 &&
      lat <= 21.5 &&
      lng >= 116.0 &&
      lng <= 127.0
    ) {
      return { lat, lng };
    }
  }

  return null;
}

export function getGoogleMapsPlaceUrl(
  lat: number,
  lng: number,
  googleMapsUrl?: string | null,
): string {
  const trimmed = googleMapsUrl?.trim();
  if (trimmed && isValidHttpUrl(trimmed)) {
    return trimmed;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`;
}

export function getGoogleMapsDirectionsUrl(
  lat: number,
  lng: number,
  driveUrl?: string | null,
): string {
  const trimmed = driveUrl?.trim();
  if (trimmed && isValidHttpUrl(trimmed)) {
    return trimmed;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;
}

export function formatDateTime(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatTimeRange(
  startInput: Date | string,
  endInput: Date | string | null | undefined,
): string {
  const start = typeof startInput === "string" ? new Date(startInput) : startInput;

  const dateStr = new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(start);

  const timeFmt = new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  if (!endInput) {
    return `${dateStr} · ${timeFmt.format(start)} – Open Time`;
  }

  const end = typeof endInput === "string" ? new Date(endInput) : endInput;
  return `${dateStr} · ${timeFmt.format(start)} – ${timeFmt.format(end)}`;
}

export function calculateOpenTimeBilling(
  startInput: Date | string,
  endInput: Date | string,
  hourlyRate: number,
  depositAmount: number,
): {
  elapsedMinutes: number;
  billedHours: number;
  totalAmount: number;
  balanceDue: number;
} {
  const start = typeof startInput === "string" ? new Date(startInput) : startInput;
  const end = typeof endInput === "string" ? new Date(endInput) : endInput;
  const elapsedMs = Math.max(0, end.getTime() - start.getTime());
  const elapsedMinutes = Math.floor(elapsedMs / 60_000);

  // 5-minute grace period, rounded up to 30-minute increments, minimum 1 hour
  const billableMinutes = Math.max(0, elapsedMinutes - 5);
  const billedHours = Math.max(1, Math.ceil(billableMinutes / 30) * 0.5);
  const totalAmount = Math.round(hourlyRate * billedHours);
  const balanceDue = Math.max(0, totalAmount - depositAmount);

  return {
    elapsedMinutes,
    billedHours,
    totalAmount,
    balanceDue,
  };
}

export function getCurrentManilaDateAndTime(): {
  dateStr: string;
  timeStr: string;
} {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    dateStr: `${get("year")}-${get("month")}-${get("day")}`,
    timeStr: `${get("hour")}:${get("minute")}`,
  };
}

export function getDefaultBookingWindow(): {
  startTime: Date;
  endTime: Date;
  dateStr: string;
  startHourStr: string;
  hours: number;
} {
  const now = new Date();
  const start = new Date(now);
  start.setMinutes(0, 0, 0);
  start.setHours(start.getHours() + 1);

  const hours = 2;
  const end = new Date(start.getTime() + hours * 60 * 60 * 1000);

  // Format date & hour in Asia/Manila for HTML inputs
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(start);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const hourNum = get("hour") === "24" ? "00" : get("hour");

  return {
    startTime: start,
    endTime: end,
    dateStr: `${get("year")}-${get("month")}-${get("day")}`,
    startHourStr: `${hourNum}:00`,
    hours,
  };
}

export function buildWindowFromInputs(
  dateStr?: string | null,
  timeStr?: string | null,
  hoursInput?: number | string | null,
): { startTime: Date; endTime: Date; hours: number } {
  const parsedHours = Math.min(12.5, Math.max(1, Number(hoursInput) || 2));

  if (dateStr && timeStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) && /^\d{2}:\d{2}$/.test(timeStr)) {
    const start = new Date(`${dateStr}T${timeStr}:00+08:00`);
    if (!Number.isNaN(start.getTime())) {
      return {
        startTime: start,
        endTime: new Date(start.getTime() + parsedHours * 60 * 60 * 1000),
        hours: parsedHours,
      };
    }
  }

  const def = getDefaultBookingWindow();
  return {
    startTime: def.startTime,
    endTime: new Date(def.startTime.getTime() + parsedHours * 60 * 60 * 1000),
    hours: parsedHours,
  };
}
