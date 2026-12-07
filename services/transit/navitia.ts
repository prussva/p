import type {
  DisruptionLevel,
  Journey,
  JourneyLeg,
  LatLng,
  TransitDisruption,
  TransitLine,
  TransitMode,
  TransitPlanOptions,
  TransitProvider,
  TransitStop,
} from "./types";

/**
 * Navitia (navitia.io, by Hove): the open journey planner behind most French
 * networks (SNCF, IDFM, TCL, Tisséo, RTM…). It answers with real-time data and
 * disruptions. A free token is created at https://navitia.io.
 */
const BASE_URL = "https://api.navitia.io/v1";

const pad = (n: number) => String(n).padStart(2, "0");

/** Navitia reads and writes local times as "YYYYMMDDTHHmmss". */
const toNavitiaDate = (seconds: number) => {
  const d = new Date(seconds * 1000);
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
};

const fromNavitiaDate = (value?: string): number => {
  if (!value) { return 0; }
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/.exec(value);
  if (!m) { return 0; }
  return Math.floor(new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() / 1000);
};

const hex = (value?: string, fallback = "#7A7A7A") => {
  if (!value) { return fallback; }
  return /^#/.test(value) ? value : `#${value}`;
};

const normalize = (value = "") => value.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

const toMode = (physical?: string, commercial?: string): TransitMode => {
  const v = normalize(`${physical ?? ""} ${commercial ?? ""}`);
  if (/metro|subway/.test(v)) { return "metro"; }
  if (/\brer\b/.test(v)) { return "rer"; }
  if (/tram/.test(v)) { return "tram"; }
  if (/train|ter\b|tgv|intercit|transilien|rail|ouigo/.test(v)) { return "train"; }
  if (/bus|car\b|coach|navette/.test(v)) { return "bus"; }
  if (/ferry|bateau|boat|fluvial/.test(v)) { return "ferry"; }
  if (/funi|telepherique|telecab|cable/.test(v)) { return "cable"; }
  return "other";
};

const toLevel = (effect?: string): DisruptionLevel => {
  switch (effect) {
  case "NO_SERVICE":
    return "blocking";
  case "REDUCED_SERVICE":
  case "SIGNIFICANT_DELAYS":
  case "DETOUR":
  case "MODIFIED_SERVICE":
  case "STOP_MOVED":
    return "warning";
  default:
    return "info";
  }
};

const LEVEL_RANK: Record<DisruptionLevel, number> = { info: 0, warning: 1, blocking: 2 };

const stripHtml = (text = "") =>
  text.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\n{3,}/g, "\n\n").trim();

const coordOf = (place: any): LatLng | undefined => {
  const c = place?.stop_point?.coord ?? place?.address?.coord ?? place?.poi?.coord ?? place?.stop_area?.coord ?? place?.coord;
  if (!c) { return undefined; }
  return [Number(c.lat), Number(c.lon)];
};

const stopOf = (place: any, time?: number): TransitStop => ({
  name: place?.stop_point?.name ?? place?.name ?? "",
  coord: coordOf(place),
  time,
});

const pathOf = (section: any): LatLng[] =>
  (section?.geojson?.coordinates ?? []).map((c: [number, number]) => [c[1], c[0]] as LatLng);

const parseDisruption = (d: any, line?: string): TransitDisruption => {
  const messages: any[] = d?.messages ?? [];
  const pick = (type: string) => messages.find(m => (m?.channel?.types ?? []).includes(type))?.text;
  const title = stripHtml(pick("title") ?? d?.severity?.name ?? "");
  const message = stripHtml(pick("mobile") ?? pick("web") ?? messages[0]?.text ?? "");
  return {
    id: String(d?.id ?? d?.disruption_id ?? Math.random()),
    title: title || message.split("\n")[0],
    message,
    level: toLevel(d?.severity?.effect),
    line,
  };
};

export const parseJourneys = (body: any): Journey[] => {
  const byId = new Map<string, any>();
  for (const d of body?.disruptions ?? []) { byId.set(d.id, d); }

  return (body?.journeys ?? []).map((j: any): Journey => {
    const legs: JourneyLeg[] = [];

    for (const s of j.sections ?? []) {
      const departure = fromNavitiaDate(s.departure_date_time);
      const arrival = fromNavitiaDate(s.arrival_date_time);
      const duration = Number(s.duration ?? arrival - departure);

      if (s.type === "public_transport" || s.type === "on_demand_transport") {
        const info = s.display_informations ?? {};
        const line: TransitLine = {
          code: info.code || info.label || info.name || "?",
          color: hex(info.color),
          textColor: hex(info.text_color, "#FFFFFF"),
          mode: toMode(info.physical_mode, info.commercial_mode),
          network: info.network,
          direction: info.direction?.replace(/\s*\(.*\)$/, ""),
          name: info.name,
        };
        const disruptions = (info.links ?? [])
          .filter((l: any) => l.type === "disruption" && byId.has(l.id))
          .map((l: any) => parseDisruption(byId.get(l.id), line.code));
        const base = fromNavitiaDate(s.base_departure_date_time);
        legs.push({
          kind: "transit",
          line,
          from: stopOf(s.from, departure),
          to: stopOf(s.to, arrival),
          stops: (s.stop_date_times ?? []).map((st: any) =>
            stopOf(st, fromNavitiaDate(st.departure_date_time ?? st.arrival_date_time))
          ),
          path: pathOf(s),
          realtime: s.data_freshness === "realtime",
          scheduledDeparture: base && base !== departure ? base : undefined,
          departure,
          arrival,
          duration,
          disruptions,
        });
      } else if (s.type === "street_network" || s.type === "transfer" || s.type === "crow_fly") {
        if (duration <= 0) { continue; }
        legs.push({
          kind: "walk",
          from: stopOf(s.from, departure),
          to: stopOf(s.to, arrival),
          distance: s.geojson?.properties?.[0]?.length ?? s.length,
          path: pathOf(s),
          departure,
          arrival,
          duration,
        });
      } else if (s.type === "waiting") {
        legs.push({ kind: "wait", departure, arrival, duration });
      }
    }

    const rides = legs.filter((l): l is Extract<JourneyLeg, { kind: "transit" }> => l.kind === "transit");
    const disruptions = rides.flatMap(r => r.disruptions);
    const worst = disruptions.reduce<DisruptionLevel | undefined>(
      (acc, d) => (!acc || LEVEL_RANK[d.level] > LEVEL_RANK[acc] ? d.level : acc),
      undefined
    );

    return {
      departure: fromNavitiaDate(j.departure_date_time),
      arrival: fromNavitiaDate(j.arrival_date_time),
      duration: Number(j.duration ?? 0),
      legs,
      lines: rides.map(r => r.line),
      transfers: Number(j.nb_transfers ?? Math.max(rides.length - 1, 0)),
      walking: Number(j.durations?.walking ?? legs.filter(l => l.kind === "walk").reduce((a, l) => a + l.duration, 0)),
      disruptions,
      disrupted: worst,
    };
  });
};

export class NavitiaProvider implements TransitProvider {
  id = "navitia";
  name = "Navitia";

  constructor(private token: string) {}

  async plan(from: LatLng, to: LatLng, options: TransitPlanOptions): Promise<Journey[]> {
    const params = [
      `from=${from[1]};${from[0]}`,
      `to=${to[1]};${to[0]}`,
      `datetime=${toNavitiaDate(options.time)}`,
      `datetime_represents=${options.represents}`,
      `count=${options.count ?? 3}`,
      "data_freshness=realtime",
      "depth=1",
      "disruption_active=true",
    ].join("&");

    const response = await fetch(`${BASE_URL}/journeys?${params}`, {
      headers: { Authorization: this.token, "Accept-Language": options.locale ?? "fr" },
    });

    if (response.status === 401 || response.status === 403) {
      throw new Error("Transport_Error_Bad_Key");
    }
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      // "no_solution", "no_origin", "date_out_of_bounds"…
      throw new Error(body?.error?.id === "no_solution" ? "Transport_Error_No_Route" : "Transport_Error_Network");
    }

    const journeys = parseJourneys(body);
    if (journeys.length === 0) {
      throw new Error("Transport_Error_No_Route");
    }
    // "be there by": keep the latest departures first, Navitia already sorts them.
    return journeys;
  }
}
