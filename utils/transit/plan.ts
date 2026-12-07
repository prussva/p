import * as Location from "expo-location";
import i18n from "i18next";
import { useCallback, useEffect, useRef, useState } from "react";

import { NavitiaProvider } from "@/services/transit/navitia";
import type { Journey, LatLng, TransitProvider } from "@/services/transit/types";
import type { TransportAddress, TransportStorage } from "@/stores/account/types";
import { warn } from "@/utils/logger/logger";

export const DEFAULT_ARRIVAL_MARGIN = 5;

export const transitToken = (transport?: TransportStorage) =>
  (transport?.apiKey?.trim() || process.env.EXPO_PUBLIC_NAVITIA_TOKEN || "").trim();

export const getTransitProvider = (transport?: TransportStorage): TransitProvider | null => {
  const token = transitToken(transport);
  return token ? new NavitiaProvider(token) : null;
};

export const isCurrentLocation = (address?: TransportAddress) => address?.firstTitle === "current_location";

/** Where the trip starts and ends, for "going to school" or "going home". */
export const tripEnds = (transport: TransportStorage | undefined, isDeparture: boolean) => {
  const from = isDeparture ? transport?.homeAddress : transport?.schoolAddress;
  const to = isDeparture ? transport?.schoolAddress : transport?.homeAddress;
  return { from, to };
};

const resolvePoint = async (address: TransportAddress): Promise<LatLng> => {
  if (!isCurrentLocation(address)) {
    return [address.latitude, address.longitude];
  }
  const permission = await Location.getForegroundPermissionsAsync();
  if (!permission.granted) {
    const asked = await Location.requestForegroundPermissionsAsync();
    if (!asked.granted) { throw new Error("Transport_Error_Location"); }
  }
  const last = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 });
  const position = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
  return [position.coords.latitude, position.coords.longitude];
};

export interface PlanRequest {
  transport?: TransportStorage;
  isDeparture: boolean;
  /** Unix seconds: start of the first course, or end of the last one. */
  targetTime: number;
  count?: number;
}

const CACHE_TTL = 2 * 60 * 1000; // real time moves, keep it short
const cache = new Map<string, { at: number; journeys: Promise<Journey[]> }>();

const cacheKey = (r: PlanRequest, from: TransportAddress, to: TransportAddress) =>
  [r.isDeparture ? "d" : "a", r.targetTime, r.count ?? 3, r.transport?.arrivalMargin ?? DEFAULT_ARRIVAL_MARGIN,
    from.firstTitle === "current_location" ? "here" : `${from.latitude},${from.longitude}`, `${to.latitude},${to.longitude}`].join("|");

/**
 * Plans the trip between home and school around a course.
 * Going to school, it arrives `arrivalMargin` minutes before the first course;
 * going home, it leaves when the last one ends.
 */
export const planSchoolTrip = async (request: PlanRequest, force = false): Promise<Journey[]> => {
  const { transport, isDeparture, targetTime } = request;
  const { from, to } = tripEnds(transport, isDeparture);
  if (!from || !to) { throw new Error("Transport_Error_Address_Not_Set"); }
  if (isCurrentLocation(to)) { throw new Error("Transport_Error_Cant_Go_To_Current_Location"); }

  const provider = getTransitProvider(transport);
  if (!provider) { throw new Error("Transport_Error_No_Key"); }

  const key = cacheKey(request, from, to);
  const hit = cache.get(key);
  if (!force && hit && Date.now() - hit.at < CACHE_TTL) {
    return hit.journeys;
  }

  const margin = (transport?.arrivalMargin ?? DEFAULT_ARRIVAL_MARGIN) * 60;
  const journeys = (async () => {
    const start = await resolvePoint(from);
    return provider.plan(start, [to.latitude, to.longitude], {
      time: isDeparture ? targetTime - margin : targetTime,
      represents: isDeparture ? "arrival" : "departure",
      count: request.count ?? 3,
      locale: i18n.language,
    });
  })();

  cache.set(key, { at: Date.now(), journeys });
  journeys.catch(() => cache.delete(key));
  return journeys;
};

export interface SchoolTripState {
  journeys: Journey[];
  journey?: Journey;
  loading: boolean;
  /** An i18n key prefix: add "_Title" / "_Description". */
  error?: string;
  reload: () => void;
}

export const useSchoolTrip = (request: PlanRequest & { enabled?: boolean }): SchoolTripState => {
  const { transport, isDeparture, targetTime, count, enabled = true } = request;
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const run = useRef(0);

  const load = useCallback((force = false) => {
    if (!enabled || !transport?.enabled) { return; }
    const id = ++run.current;
    setLoading(true);
    planSchoolTrip({ transport, isDeparture, targetTime, count }, force)
      .then(result => {
        if (id !== run.current) { return; }
        setJourneys(result);
        setError(undefined);
      })
      .catch((e: unknown) => {
        if (id !== run.current) { return; }
        const message = e instanceof Error ? e.message : String(e);
        if (!message.startsWith("Transport_Error")) { warn(`Transit: ${message}`); }
        setJourneys([]);
        setError(message.startsWith("Transport_Error") ? message : "Transport_Error_Network");
      })
      .finally(() => { if (id === run.current) { setLoading(false); } });
  }, [enabled, transport, isDeparture, targetTime, count]);

  useEffect(() => { load(); }, [load]);

  return { journeys, journey: journeys[0], loading, error, reload: () => load(true) };
};

export const formatClock = (seconds: number) =>
  new Date(seconds * 1000).toLocaleTimeString(i18n.language, { hour: "2-digit", minute: "2-digit" });

export const formatMinutes = (seconds: number) => {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) { return `${minutes} min`; }
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${pad2(m)}` : `${h} h`;
};

const pad2 = (n: number) => String(n).padStart(2, "0");

export const formatDistance = (meters?: number) => {
  if (meters === undefined || !isFinite(meters)) { return undefined; }
  return meters < 1000 ? `${Math.round(meters / 10) * 10} m` : `${(meters / 1000).toFixed(1).replace(".", ",")} km`;
};
