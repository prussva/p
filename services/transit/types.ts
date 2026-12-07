/** Times are Unix seconds, coordinates are [latitude, longitude]. */
export type LatLng = [number, number];

export type TransitMode = "metro" | "tram" | "bus" | "train" | "rer" | "ferry" | "cable" | "other";

export interface TransitLine {
  code: string;
  /** "#RRGGBB" */
  color: string;
  textColor: string;
  mode: TransitMode;
  network?: string;
  direction?: string;
  name?: string;
}

export interface TransitStop {
  name: string;
  coord?: LatLng;
  /** Departure (or arrival, for the last stop) at this stop. */
  time?: number;
}

export type DisruptionLevel = "info" | "warning" | "blocking";

export interface TransitDisruption {
  id: string;
  title: string;
  message: string;
  level: DisruptionLevel;
  /** The line it concerns, when known. */
  line?: string;
}

interface BaseLeg {
  departure: number;
  arrival: number;
  /** Seconds */
  duration: number;
}

export interface WalkLeg extends BaseLeg {
  kind: "walk";
  from: TransitStop;
  to: TransitStop;
  /** Meters */
  distance?: number;
  path: LatLng[];
}

export interface RideLeg extends BaseLeg {
  kind: "transit";
  line: TransitLine;
  from: TransitStop;
  to: TransitStop;
  /** Every stop served, the boarding and alighting ones included. */
  stops: TransitStop[];
  path: LatLng[];
  realtime: boolean;
  /** Departure from the timetable, when real time moved it. */
  scheduledDeparture?: number;
  disruptions: TransitDisruption[];
}

export interface WaitLeg extends BaseLeg {
  kind: "wait";
}

export type JourneyLeg = WalkLeg | RideLeg | WaitLeg;

export interface Journey {
  departure: number;
  arrival: number;
  duration: number;
  legs: JourneyLeg[];
  /** Lines in riding order. */
  lines: TransitLine[];
  transfers: number;
  /** Seconds spent walking. */
  walking: number;
  disruptions: TransitDisruption[];
  /** The worst disruption on the way. */
  disrupted?: DisruptionLevel;
}

export interface TransitPlanOptions {
  /** Unix seconds */
  time: number;
  /** "arrival": be there by `time`. "departure": leave at `time`. */
  represents: "arrival" | "departure";
  count?: number;
  locale?: string;
}

export interface TransitProvider {
  id: string;
  name: string;
  plan(from: LatLng, to: LatLng, options: TransitPlanOptions): Promise<Journey[]>;
}
