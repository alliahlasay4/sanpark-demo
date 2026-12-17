"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AdvancedMarker,
  APIProvider,
  Map,
  useMap,
  useMapsLibrary,
} from "@vis.gl/react-google-maps";
import { ExternalLink, MapPin, Search, X } from "lucide-react";
import { formatPeso, getGoogleMapsDirectionsUrl } from "@/lib/format";

export interface MapEstablishment {
  id: string;
  slug: string;
  name: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  hourlyRate: number;
  motorcycleRate: number;
  totalSlots: number;
  availableSlots: number;
  isCovered: boolean;
}

interface ParkingMapProps {
  establishments: MapEstablishment[];
  selectedId: string | null;
  hoveredId: string | null;
  vehicleType?: "CAR" | "MOTORCYCLE";
  onSelect: (id: string) => void;
  searchParamsString?: string;
  showPlacesSearch?: boolean;
  centerOverride?: { lat: number; lng: number };
  zoomOverride?: number;
}

interface PlaceSuggestionItem {
  placeId: string;
  mainText: string;
  secondaryText: string;
  placePrediction: google.maps.places.PlacePrediction;
}

function PlacesDestinationSearch() {
  const map = useMap();
  const placesLib = useMapsLibrary("places");
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<PlaceSuggestionItem[]>([]);
  const [open, setOpen] = useState(false);
  const sessionTokenRef =
    useRef<google.maps.places.AutocompleteSessionToken | null>(null);

  useEffect(() => {
    if (!placesLib || !query.trim() || query.trim().length < 2) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        const { suggestions: raw } =
          await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: query.trim(),
            sessionToken: sessionTokenRef.current,
            includedRegionCodes: ["PH"],
            locationBias: {
              center: { lat: 14.5995, lng: 120.9842 },
              radius: 50000,
            },
          });

        if (cancelled) return;
        const mapped: PlaceSuggestionItem[] = raw
          .filter((item) => item.placePrediction)
          .slice(0, 5)
          .map((item) => ({
            placeId: item.placePrediction!.placeId,
            mainText:
              item.placePrediction!.mainText?.text ??
              item.placePrediction!.text.text,
            secondaryText: item.placePrediction!.secondaryText?.text ?? "",
            placePrediction: item.placePrediction!,
          }));
        setSuggestions(mapped);
        setOpen(mapped.length > 0);
      } catch {
        if (!cancelled) setSuggestions([]);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [placesLib, query]);

  async function handleSelectSuggestion(item: PlaceSuggestionItem) {
    try {
      const place = item.placePrediction.toPlace();
      await place.fetchFields({ fields: ["location", "displayName"] });
      sessionTokenRef.current = null;
      setQuery(item.mainText);
      setOpen(false);

      if (place.location && map) {
        map.panTo({
          lat: place.location.lat(),
          lng: place.location.lng(),
        });
        map.setZoom(15);
      }
    } catch {
      setOpen(false);
    }
  }

  return (
    <div className="relative z-20 w-full max-w-sm">
      <div className="flex items-center gap-2 rounded-2xl border border-zinc-200 bg-white px-3.5 py-2.5 shadow-lg focus-within:border-[#FE181A]">
        <Search className="h-4 w-4 shrink-0 text-[#FE181A]" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            const val = e.target.value;
            setQuery(val);
            if (!val.trim() || val.trim().length < 2) {
              setSuggestions([]);
              setOpen(false);
            }
          }}
          placeholder="Search city, mall, or landmark in the Philippines"
          className="w-full bg-transparent text-sm text-[#0B0B0D] placeholder:text-zinc-400 focus:outline-none"
          aria-label="Search landmark on Google Maps"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setSuggestions([]);
              setOpen(false);
            }}
            className="rounded p-1 text-zinc-400 hover:text-[#0B0B0D]"
            aria-label="Clear landmark search"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {open && suggestions.length > 0 && (
        <ul className="mt-1.5 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl">
          {suggestions.map((item) => (
            <li key={item.placeId}>
              <button
                type="button"
                onClick={() => handleSelectSuggestion(item)}
                className="flex w-full cursor-pointer items-start gap-2.5 px-3.5 py-2.5 text-left text-sm hover:bg-[#F5F5F7]"
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#FE181A]" />
                <div>
                  <div className="font-semibold text-[#0B0B0D]">
                    {item.mainText}
                  </div>
                  {item.secondaryText && (
                    <div className="text-xs text-zinc-500">
                      {item.secondaryText}
                    </div>
                  )}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function MapViewportSync({
  selectedLot,
}: {
  selectedLot: MapEstablishment | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (map && selectedLot) {
      map.panTo({ lat: selectedLot.lat, lng: selectedLot.lng });
    }
  }, [map, selectedLot]);

  return null;
}

export function ParkingMap({
  establishments,
  selectedId,
  hoveredId,
  vehicleType = "CAR",
  onSelect,
  searchParamsString = "",
  showPlacesSearch = true,
  centerOverride,
  zoomOverride,
}: ParkingMapProps) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
  const selectedLot =
    establishments.find((lot) => lot.id === selectedId) ?? null;

  if (!apiKey) {
    return (
      <div className="flex h-full min-h-[420px] w-full flex-col items-center justify-center rounded-3xl border border-zinc-200 bg-white p-6 text-center">
        <MapPin className="h-10 w-10 text-[#FE181A]" />
        <h3 className="mt-3 font-display text-lg font-bold text-[#0B0B0D]">
          Google Maps key required
        </h3>
        <p className="mt-1 max-w-md text-sm text-zinc-600">
          Add{" "}
          <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs">
            NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
          </code>{" "}
          to your environment variables to render the interactive map.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-full min-h-[420px] w-full overflow-hidden rounded-3xl border border-zinc-200 bg-zinc-100 shadow-sm">
      <APIProvider apiKey={apiKey} region="PH" language="en">
        {showPlacesSearch && (
          <div className="pointer-events-none absolute left-3 right-3 top-3 z-10 flex justify-start">
            <div className="pointer-events-auto w-full max-w-sm">
              <PlacesDestinationSearch />
            </div>
          </div>
        )}

        <Map
          mapId="DEMO_MAP_ID"
          defaultCenter={centerOverride ?? { lat: 14.6035, lng: 121.039 }}
          defaultZoom={zoomOverride ?? 14}
          gestureHandling="greedy"
          disableDefaultUI={false}
          streetViewControl={false}
          mapTypeControl={false}
          internalUsageAttributionIds={["gmp_git_agentskills_v1"]}
          className="h-full w-full"
        >
          <MapViewportSync selectedLot={selectedLot} />

          {establishments.map((lot) => {
            const isSelected = lot.id === selectedId;
            const isHovered = lot.id === hoveredId;
            const rate =
              vehicleType === "MOTORCYCLE" ? lot.motorcycleRate : lot.hourlyRate;
            const isFull = lot.availableSlots <= 0;

            return (
              <AdvancedMarker
                key={lot.id}
                position={{ lat: lot.lat, lng: lot.lng }}
                onClick={() => onSelect(lot.id)}
                zIndex={isSelected ? 30 : isHovered ? 20 : 10}
              >
                <button
                  type="button"
                  onClick={() => onSelect(lot.id)}
                  className={`cursor-pointer rounded-full border px-3 py-1.5 font-mono text-xs font-bold tabular-nums shadow-md transition-transform ${
                    isSelected
                      ? "scale-110 border-[#FE181A] bg-[#FE181A] text-white shadow-lg"
                      : isHovered
                        ? "scale-105 border-[#0B0B0D] bg-[#0B0B0D] text-white"
                        : isFull
                          ? "border-zinc-300 bg-zinc-200 text-zinc-500"
                          : "border-zinc-300 bg-white text-[#0B0B0D] hover:border-[#FE181A] hover:text-[#D91012]"
                  }`}
                >
                  {isFull ? "Full" : `${formatPeso(rate)}/hr`}
                </button>
              </AdvancedMarker>
            );
          })}
        </Map>

        {selectedLot && (
          <div className="absolute bottom-3 left-3 right-3 z-10 mx-auto max-w-md rounded-3xl border border-zinc-200 bg-white p-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#D91012]">
                  {selectedLot.area}
                </p>
                <h4 className="truncate font-display text-base font-bold text-[#0B0B0D]">
                  {selectedLot.name}
                </h4>
                <p className="mt-0.5 line-clamp-1 text-xs text-zinc-500">
                  {selectedLot.address}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="font-mono text-lg font-bold tabular-nums text-[#0B0B0D]">
                  {formatPeso(
                    vehicleType === "MOTORCYCLE"
                      ? selectedLot.motorcycleRate
                      : selectedLot.hourlyRate,
                  )}
                  <span className="font-sans text-xs font-normal text-zinc-500">
                    /hr
                  </span>
                </p>
                <p
                  className={`text-xs font-bold ${
                    selectedLot.availableSlots > 0
                      ? "text-emerald-700"
                      : "text-zinc-500"
                  }`}
                >
                  {selectedLot.availableSlots > 0
                    ? `${selectedLot.availableSlots} open`
                    : "Fully booked"}
                </p>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-zinc-100 pt-3">
              <a
                href={getGoogleMapsDirectionsUrl(selectedLot.lat, selectedLot.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-zinc-200 bg-[#F5F5F7] px-3.5 py-1.5 text-xs font-bold text-[#0B0B0D] transition hover:border-[#FE181A] hover:text-[#D91012]"
              >
                <span>Google Maps</span>
                <ExternalLink className="h-3.5 w-3.5 text-[#FE181A]" />
              </a>
              <Link
                href={`/parking/${selectedLot.slug}${searchParamsString ? `?${searchParamsString}` : ""}`}
                className="inline-flex min-h-[42px] items-center justify-center rounded-full bg-[#FE181A] px-5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#D91012]"
              >
                Reserve Spot →
              </Link>
            </div>
          </div>
        )}
      </APIProvider>
    </div>
  );
}
