"use client";

import { AdvancedMarker, APIProvider, Map } from "@vis.gl/react-google-maps";
import { MapPin } from "lucide-react";

interface SingleLotMapProps {
  name: string;
  lat: number;
  lng: number;
}

export function SingleLotMap({ name, lat, lng }: SingleLotMapProps) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

  if (!apiKey) {
    return (
      <div className="flex h-[280px] w-full flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
        <MapPin className="h-8 w-8 text-teal-700" />
        <p className="mt-2 text-sm text-slate-600">
          Add Google Maps API key to preview lot location.
        </p>
      </div>
    );
  }

  return (
    <div className="h-[280px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
      <APIProvider apiKey={apiKey} region="PH" language="en">
        <Map
          mapId="DEMO_MAP_ID"
          defaultCenter={{ lat, lng }}
          defaultZoom={16}
          gestureHandling="cooperative"
          streetViewControl={false}
          mapTypeControl={false}
          internalUsageAttributionIds={["gmp_git_agentskills_v1"]}
          className="h-full w-full"
        >
          <AdvancedMarker position={{ lat, lng }} title={name}>
            <div className="rounded-full border-2 border-white bg-teal-700 px-3 py-1.5 text-sm font-bold text-white shadow-lg">
              P · {name}
            </div>
          </AdvancedMarker>
        </Map>
      </APIProvider>
    </div>
  );
}
