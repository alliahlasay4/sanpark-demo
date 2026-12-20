"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Images, X } from "lucide-react";

interface LotPhotoGalleryProps {
  name: string;
  area: string;
  images: string[];
}

export function LotPhotoGallery({ name, area, images }: LotPhotoGalleryProps) {
  const safeImages = images.length > 0 ? images : ["/lots/greenhills.svg"];
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    if (lightboxIndex === null) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setLightboxIndex(null);
      } else if (e.key === "ArrowRight") {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % safeImages.length,
        );
      } else if (e.key === "ArrowLeft") {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + safeImages.length) % safeImages.length,
        );
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIndex, safeImages.length]);

  const areaBadge = (
    <span className="pointer-events-none absolute left-4 top-4 rounded-full bg-[#0B0B0D] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-md">
      {area}
    </span>
  );

  if (safeImages.length === 1) {
    return (
      <div className="relative h-56 w-full border-b border-zinc-100 bg-[#F4F4F6] sm:h-68">
        <img
          src={safeImages[0]}
          alt={name}
          className="h-full w-full object-cover"
        />
        {areaBadge}
      </div>
    );
  }

  const desktopThumbs = safeImages.slice(1, 5);
  const extraCount = Math.max(0, safeImages.length - 5);

  return (
    <>
      {/* Mobile: Cover + horizontal thumbnail strip */}
      <div className="border-b border-zinc-100 bg-[#F4F4F6] sm:hidden">
        <button
          type="button"
          onClick={() => setLightboxIndex(0)}
          className="relative block h-56 w-full cursor-pointer overflow-hidden"
        >
          <img
            src={safeImages[0]}
            alt={name}
            className="h-full w-full object-cover"
          />
          {areaBadge}
          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-black/75 px-3 py-1 text-xs font-bold text-white backdrop-blur-sm">
            <Images className="h-3.5 w-3.5" />
            {safeImages.length} photos
          </span>
        </button>
        <div className="flex gap-2 overflow-x-auto p-2.5">
          {safeImages.slice(1).map((url, i) => (
            <button
              key={`${url}-${i}`}
              type="button"
              onClick={() => setLightboxIndex(i + 1)}
              className="h-16 w-20 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-zinc-200 bg-zinc-200"
            >
              <img
                src={url}
                alt={`${name} photo ${i + 2}`}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      </div>

      {/* Desktop: Airbnb-style bento grid */}
      <div className="relative hidden h-72 w-full gap-1.5 border-b border-zinc-100 bg-white p-1.5 sm:grid sm:grid-cols-4 sm:grid-rows-2">
        <button
          type="button"
          onClick={() => setLightboxIndex(0)}
          className="relative col-span-2 row-span-2 cursor-pointer overflow-hidden rounded-l-2xl bg-[#F4F4F6]"
        >
          <img
            src={safeImages[0]}
            alt={name}
            className="h-full w-full object-cover transition duration-300 hover:scale-[1.03]"
          />
          {areaBadge}
        </button>

        {desktopThumbs.map((url, i) => {
          const isLast = i === desktopThumbs.length - 1;
          const isSingleRightCol = desktopThumbs.length === 1;
          const isTwoRight = desktopThumbs.length === 2;
          const spanClass = isSingleRightCol
            ? "col-span-2 row-span-2 rounded-r-2xl"
            : isTwoRight
              ? "col-span-2 row-span-1 first-of-type:rounded-tr-2xl last-of-type:rounded-br-2xl"
              : i === 1
                ? "col-span-1 row-span-1 rounded-tr-2xl"
                : i === 3
                  ? "col-span-1 row-span-1 rounded-br-2xl"
                  : "col-span-1 row-span-1";

          return (
            <button
              key={`${url}-${i}`}
              type="button"
              onClick={() => setLightboxIndex(i + 1)}
              className={`relative cursor-pointer overflow-hidden bg-[#F4F4F6] ${spanClass} ${
                desktopThumbs.length === 3 && i === 2 ? "col-span-2 rounded-br-2xl" : ""
              }`}
            >
              <img
                src={url}
                alt={`${name} photo ${i + 2}`}
                className="h-full w-full object-cover transition duration-300 hover:scale-[1.04]"
              />
              {isLast && extraCount > 0 && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/55 text-sm font-bold text-white backdrop-blur-[1px]">
                  +{extraCount} more
                </div>
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setLightboxIndex(0)}
          className="absolute bottom-3.5 right-3.5 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-zinc-200 bg-white/95 px-3.5 py-1.5 text-xs font-bold text-[#0B0B0D] shadow-md backdrop-blur transition hover:border-[#FE181A]"
        >
          <Images className="h-3.5 w-3.5 text-[#FE181A]" />
          <span>Show all {safeImages.length} photos</span>
        </button>
      </div>

      {/* Lightbox Modal */}
      {lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${name} photo gallery`}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/92 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxIndex(null);
          }}
        >
          <div className="mb-3 flex w-full max-w-5xl items-center justify-between text-white">
            <span className="font-mono text-xs font-bold tracking-wider text-zinc-300">
              {lightboxIndex + 1} / {safeImages.length}
            </span>
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Close photo viewer"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="relative flex w-full max-w-5xl flex-1 items-center justify-center">
            <button
              type="button"
              onClick={() =>
                setLightboxIndex(
                  (lightboxIndex - 1 + safeImages.length) % safeImages.length,
                )
              }
              aria-label="Previous photo"
              className="absolute left-2 z-10 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white ring-1 ring-white/20 transition hover:bg-[#FE181A] sm:left-4"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>

            <img
              src={safeImages[lightboxIndex]}
              alt={`${name} photo ${lightboxIndex + 1}`}
              className="max-h-[75vh] w-auto max-w-full rounded-2xl object-contain shadow-2xl"
            />

            <button
              type="button"
              onClick={() =>
                setLightboxIndex((lightboxIndex + 1) % safeImages.length)
              }
              aria-label="Next photo"
              className="absolute right-2 z-10 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white ring-1 ring-white/20 transition hover:bg-[#FE181A] sm:right-4"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>

          <div className="mt-4 flex max-w-5xl gap-2 overflow-x-auto pb-1">
            {safeImages.map((url, i) => (
              <button
                key={`thumb-${url}-${i}`}
                type="button"
                onClick={() => setLightboxIndex(i)}
                className={`h-14 w-20 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 transition ${
                  i === lightboxIndex
                    ? "border-[#FE181A] opacity-100"
                    : "border-transparent opacity-55 hover:opacity-90"
                }`}
              >
                <img
                  src={url}
                  alt={`Thumbnail ${i + 1}`}
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
