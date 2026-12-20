"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, ImagePlus, Star, X } from "lucide-react";

export interface ExistingLotImage {
  id: string;
  fileName: string;
  url: string;
}

export type CoverSelection =
  | { kind: "existing"; id: string }
  | { kind: "new"; index: number }
  | null;

interface LotPhotoUploaderProps {
  existingImages?: ExistingLotImage[];
  removedImageIds?: string[];
  onRemoveExisting?: (imageId: string) => void;
  newFiles: File[];
  onAddFiles: (files: File[]) => void;
  onRemoveNew: (index: number) => void;
  coverSelection: CoverSelection;
  onSelectCover: (selection: NonNullable<CoverSelection>) => void;
  maxPhotos?: number;
}

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function isAllowedImageFile(file: File): boolean {
  const mime = file.type.toLowerCase().trim();
  if (mime === "image/jpg" || ALLOWED_TYPES.has(mime)) return true;
  const lower = file.name.toLowerCase();
  return (
    lower.endsWith(".jpg") ||
    lower.endsWith(".jpeg") ||
    lower.endsWith(".png") ||
    lower.endsWith(".webp")
  );
}

export function LotPhotoUploader({
  existingImages = [],
  removedImageIds = [],
  onRemoveExisting,
  newFiles,
  onAddFiles,
  onRemoveNew,
  coverSelection,
  onSelectCover,
  maxPhotos = 8,
}: LotPhotoUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const removedSet = useMemo(
    () => new Set(removedImageIds),
    [removedImageIds],
  );
  const visibleExisting = useMemo(
    () => existingImages.filter((img) => !removedSet.has(img.id)),
    [existingImages, removedSet],
  );

  const previewUrls = useMemo(
    () => newFiles.map((file) => URL.createObjectURL(file)),
    [newFiles],
  );

  useEffect(() => {
    return () => {
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [previewUrls]);

  const totalCount = visibleExisting.length + newFiles.length;
  const remainingSlots = Math.max(0, maxPhotos - totalCount);

  const effectiveCover: CoverSelection = useMemo(() => {
    if (
      coverSelection?.kind === "existing" &&
      visibleExisting.some((img) => img.id === coverSelection.id)
    ) {
      return coverSelection;
    }
    if (
      coverSelection?.kind === "new" &&
      coverSelection.index >= 0 &&
      coverSelection.index < newFiles.length
    ) {
      return coverSelection;
    }
    if (visibleExisting.length > 0) {
      return { kind: "existing", id: visibleExisting[0].id };
    }
    if (newFiles.length > 0) {
      return { kind: "new", index: 0 };
    }
    return null;
  }, [coverSelection, visibleExisting, newFiles.length]);

  function handleIncomingFiles(fileList: FileList | File[]) {
    setError(null);
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    if (remainingSlots <= 0) {
      setError(`Maximum of ${maxPhotos} photos reached. Remove one to add another.`);
      return;
    }

    const accepted: File[] = [];
    let rejectedType = 0;
    let rejectedSize = 0;
    let skippedOverflow = 0;

    for (const file of incoming) {
      if (!isAllowedImageFile(file)) {
        rejectedType += 1;
        continue;
      }
      if (file.size > MAX_BYTES) {
        rejectedSize += 1;
        continue;
      }
      if (accepted.length >= remainingSlots) {
        skippedOverflow += 1;
        continue;
      }
      accepted.push(file);
    }

    if (accepted.length > 0) {
      onAddFiles(accepted);
    }

    const issues: string[] = [];
    if (rejectedType > 0) {
      issues.push("Only JPG, PNG, or WebP images are supported.");
    }
    if (rejectedSize > 0) {
      issues.push("Each photo must be 5 MB or smaller.");
    }
    if (skippedOverflow > 0) {
      issues.push(`Only ${maxPhotos} photos are allowed per listing.`);
    }
    if (issues.length > 0) {
      setError(issues.join(" "));
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-700">
            Parking Lot Photos
          </p>
          <p className="text-xs text-zinc-500">
            Upload JPG, PNG, or WebP images (up to 5 MB each). The cover photo shows first to drivers.
          </p>
        </div>
        <span className="rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 font-mono text-xs font-bold text-zinc-700">
          {totalCount} / {maxPhotos} photos
        </span>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleIncomingFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-6 text-center transition ${
          dragging
            ? "border-[#FE181A] bg-[#FFF1F1]"
            : "border-zinc-300 bg-white hover:border-[#FE181A] hover:bg-zinc-50"
        } ${remainingSlots <= 0 ? "opacity-60" : ""}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) handleIncomingFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF1F1] text-[#FE181A]">
          <ImagePlus className="h-5 w-5" />
        </div>
        <p className="mt-2 text-sm font-bold text-[#0B0B0D]">
          {remainingSlots > 0
            ? "Drag photos here or click to upload"
            : "Photo limit reached"}
        </p>
        <p className="mt-0.5 text-xs text-zinc-500">
          Show the entrance gate, parking bays, lighting, and signage
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-700" />
          <span>{error}</span>
        </div>
      )}

      {totalCount > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {visibleExisting.map((img) => {
            const isCover =
              effectiveCover?.kind === "existing" &&
              effectiveCover.id === img.id;
            return (
              <div
                key={`existing-${img.id}`}
                className={`group relative overflow-hidden rounded-2xl border bg-white ${
                  isCover ? "border-[#FE181A] ring-2 ring-[#FE181A]/20" : "border-zinc-200"
                }`}
              >
                <div className="aspect-[4/3] w-full bg-zinc-100">
                  <img
                    src={img.url}
                    alt={img.fileName}
                    className="h-full w-full object-cover"
                  />
                </div>
                {isCover && (
                  <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#FE181A] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow">
                    <Star className="h-2.5 w-2.5 fill-white" />
                    Cover
                  </span>
                )}
                {onRemoveExisting && (
                  <button
                    type="button"
                    aria-label={`Remove ${img.fileName}`}
                    onClick={() => onRemoveExisting(img.id)}
                    className="absolute right-2 top-2 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-black/70 text-white transition hover:bg-[#FE181A]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                {!isCover && (
                  <button
                    type="button"
                    onClick={() => onSelectCover({ kind: "existing", id: img.id })}
                    className="w-full cursor-pointer border-t border-zinc-100 bg-white px-2 py-1.5 text-[11px] font-bold text-zinc-700 transition hover:bg-[#FFF1F1] hover:text-[#D91012]"
                  >
                    Set as Cover
                  </button>
                )}
              </div>
            );
          })}

          {newFiles.map((file, idx) => {
            const isCover =
              effectiveCover?.kind === "new" && effectiveCover.index === idx;
            return (
              <div
                key={`new-${file.name}-${file.size}-${idx}`}
                className={`group relative overflow-hidden rounded-2xl border bg-white ${
                  isCover ? "border-[#FE181A] ring-2 ring-[#FE181A]/20" : "border-zinc-200"
                }`}
              >
                <div className="aspect-[4/3] w-full bg-zinc-100">
                  <img
                    src={previewUrls[idx]}
                    alt={file.name}
                    className="h-full w-full object-cover"
                  />
                </div>
                {isCover && (
                  <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#FE181A] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow">
                    <Star className="h-2.5 w-2.5 fill-white" />
                    Cover
                  </span>
                )}
                <button
                  type="button"
                  aria-label={`Remove ${file.name}`}
                  onClick={() => onRemoveNew(idx)}
                  className="absolute right-2 top-2 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-black/70 text-white transition hover:bg-[#FE181A]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
                {!isCover ? (
                  <button
                    type="button"
                    onClick={() => onSelectCover({ kind: "new", index: idx })}
                    className="w-full cursor-pointer border-t border-zinc-100 bg-white px-2 py-1.5 text-[11px] font-bold text-zinc-700 transition hover:bg-[#FFF1F1] hover:text-[#D91012]"
                  >
                    Set as Cover
                  </button>
                ) : (
                  <p className="border-t border-zinc-100 bg-[#FFF1F1] px-2 py-1.5 text-center text-[11px] font-bold text-[#D91012]">
                    New Cover Photo
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
