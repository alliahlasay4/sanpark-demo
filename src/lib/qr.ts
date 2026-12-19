export interface ParsedSanParkQr {
  referenceCode: string;
  plate?: string;
  lot?: string;
}

const REFERENCE_CODE_PATTERN = /^SP-[A-Z0-9-]+$/i;

export function parseSanParkQrPayload(raw: string): ParsedSanParkQr | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (typeof parsed === "object" && parsed !== null) {
      const record = parsed as Record<string, unknown>;
      if (typeof record.ref === "string" && record.ref.trim().length > 0) {
        const plate =
          typeof record.plate === "string" && record.plate.trim().length > 0
            ? record.plate.trim().toUpperCase()
            : undefined;
        const lot =
          typeof record.lot === "string" && record.lot.trim().length > 0
            ? record.lot.trim()
            : undefined;
        return {
          referenceCode: record.ref.trim().toUpperCase(),
          plate,
          lot,
        };
      }
    }
  } catch {
    // Not JSON — fall through to plain reference code matching.
  }

  if (REFERENCE_CODE_PATTERN.test(trimmed)) {
    return {
      referenceCode: trimmed.toUpperCase(),
    };
  }

  return null;
}
