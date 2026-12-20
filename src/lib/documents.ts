export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_LOT_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_LOT_IMAGES = 8;

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export function resolveDocumentMime(file: File): string | null {
  const rawType = file.type.toLowerCase().trim();
  if (rawType === "image/jpg") return "image/jpeg";
  if (ALLOWED_MIME_TYPES.has(rawType)) return rawType;

  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg")) {
    return "image/jpeg";
  }
  if (lowerName.endsWith(".png")) return "image/png";
  if (lowerName.endsWith(".webp")) return "image/webp";
  if (lowerName.endsWith(".pdf")) return "application/pdf";
  return null;
}

export function resolveImageMime(file: File): string | null {
  const mime = resolveDocumentMime(file);
  if (!mime || !ALLOWED_IMAGE_MIME_TYPES.has(mime)) return null;
  return mime;
}

export function validateUploadedDocument(
  entry: FormDataEntryValue | null,
  label: string,
): { ok: true; file: File; mime: string } | { ok: false; error: string } {
  if (!(entry instanceof File) || entry.size === 0) {
    return { ok: false, error: `Please upload your ${label}.` };
  }
  if (entry.size > MAX_DOCUMENT_BYTES) {
    return {
      ok: false,
      error: `${label} must be 5 MB or smaller.`,
    };
  }
  const mime = resolveDocumentMime(entry);
  if (!mime) {
    return {
      ok: false,
      error: `${label} must be a JPG, PNG, WebP, or PDF file.`,
    };
  }
  return { ok: true, file: entry, mime };
}

export function validateUploadedImage(
  entry: FormDataEntryValue | null,
  label: string,
): { ok: true; file: File; mime: string } | { ok: false; error: string } {
  if (!(entry instanceof File) || entry.size === 0) {
    return { ok: false, error: `Please upload a valid ${label}.` };
  }
  if (entry.size > MAX_LOT_IMAGE_BYTES) {
    return {
      ok: false,
      error: `${label} must be 5 MB or smaller.`,
    };
  }
  const mime = resolveImageMime(entry);
  if (!mime) {
    return {
      ok: false,
      error: `${label} must be a JPG, PNG, or WebP image.`,
    };
  }
  return { ok: true, file: entry, mime };
}
