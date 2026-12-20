import {
  extractLatLngFromGoogleMapsUrl,
  getGoogleMapsDirectionsUrl,
  isValidHttpUrl,
} from "@/lib/format";

function isAllowedGoogleMapsHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === "maps.app.goo.gl" ||
    host === "goo.gl" ||
    host === "g.co" ||
    host === "maps.google.com" ||
    host === "www.google.com" ||
    host === "google.com" ||
    host === "maps.google.com.ph" ||
    host === "www.google.com.ph" ||
    host === "google.com.ph"
  );
}

export async function resolveGoogleMapsLocation(rawUrl: string): Promise<
  | {
      ok: true;
      lat: number;
      lng: number;
      googleMapsUrl: string;
      driveUrl: string;
    }
  | { ok: false; error: string }
> {
  const trimmed = rawUrl.trim();
  if (!trimmed || !isValidHttpUrl(trimmed)) {
    return {
      ok: false,
      error: "Please paste a valid Google Maps link (https://...).",
    };
  }

  let currentUrl = trimmed;
  try {
    const initialParsed = new URL(currentUrl);
    if (!isAllowedGoogleMapsHost(initialParsed.hostname)) {
      return {
        ok: false,
        error:
          "Please use a Google Maps link (e.g. maps.app.goo.gl or google.com/maps).",
      };
    }
  } catch {
    return { ok: false, error: "Invalid Google Maps URL." };
  }

  // Fast path: full URL already contains coordinates
  const directCoords = extractLatLngFromGoogleMapsUrl(currentUrl);
  if (directCoords) {
    return {
      ok: true,
      lat: directCoords.lat,
      lng: directCoords.lng,
      googleMapsUrl: trimmed,
      driveUrl: getGoogleMapsDirectionsUrl(directCoords.lat, directCoords.lng),
    };
  }

  // Follow short-link redirects safely (SSRF-guarded host allowlist)
  try {
    for (let hop = 0; hop < 6; hop += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      let res: Response;
      try {
        res = await fetch(currentUrl, {
          method: "GET",
          redirect: "manual",
          signal: controller.signal,
          headers: {
            "User-Agent": "Mozilla/5.0 (compatible; SanParkBot/1.0)",
            Accept: "text/html,application/xhtml+xml",
          },
        });
      } finally {
        clearTimeout(timeout);
      }

      const locationHeader = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && locationHeader) {
        const nextUrl = new URL(locationHeader, currentUrl).toString();
        const nextHost = new URL(nextUrl).hostname;
        if (!isAllowedGoogleMapsHost(nextHost)) {
          break;
        }
        currentUrl = nextUrl;
        const hopCoords = extractLatLngFromGoogleMapsUrl(currentUrl);
        if (hopCoords) {
          return {
            ok: true,
            lat: hopCoords.lat,
            lng: hopCoords.lng,
            googleMapsUrl: trimmed,
            driveUrl: getGoogleMapsDirectionsUrl(hopCoords.lat, hopCoords.lng),
          };
        }
        continue;
      }

      // Final page: check final URL and body fallback
      const finalCoords = extractLatLngFromGoogleMapsUrl(res.url || currentUrl);
      if (finalCoords) {
        return {
          ok: true,
          lat: finalCoords.lat,
          lng: finalCoords.lng,
          googleMapsUrl: trimmed,
          driveUrl: getGoogleMapsDirectionsUrl(finalCoords.lat, finalCoords.lng),
        };
      }

      const html = await res.text();
      const bodyCoords = extractLatLngFromGoogleMapsUrl(html);
      if (bodyCoords) {
        return {
          ok: true,
          lat: bodyCoords.lat,
          lng: bodyCoords.lng,
          googleMapsUrl: trimmed,
          driveUrl: getGoogleMapsDirectionsUrl(bodyCoords.lat, bodyCoords.lng),
        };
      }
      break;
    }
  } catch {
    return {
      ok: false,
      error:
        "Could not resolve that Google Maps short link right now. Please try again or paste the full google.com/maps link.",
    };
  }

  return {
    ok: false,
    error:
      "Could not extract coordinates from that Google Maps link. Make sure it points to a pinned location in the Philippines.",
  };
}
