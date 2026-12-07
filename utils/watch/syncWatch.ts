import { getWeekNumberFromDate } from "@/database/useHomework";
import { getManager } from "@/services/shared";
import { CourseStatus, CourseType } from "@/services/shared/timetable";
import { getCurrentPeriod } from "@/utils/grades/helper/period";
import { getSubjectColor } from "@/utils/subjects/colors";
import { getSubjectEmoji } from "@/utils/subjects/emoji";
import { getSubjectName } from "@/utils/subjects/name";
import { error, warn } from "@/utils/logger/logger";
import { sendToWatch, watchIsSupported } from "@/modules/papillon-watch";
import { useAccountStore } from "@/stores/account";
import { findManualRefs, formatRef } from "@/utils/manuals/refs";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const QRCode: { create: (text: string, o: { errorCorrectionLevel: string }) => { modules: { size: number; data: ArrayLike<number> } } } = require("qrcode");

/** watchOS has no CoreImage QR generator: send the matrix ("0"/"1", row by row). */
const qrMatrix = (text?: string) => {
  if (!text) { return undefined; }
  try {
    const { size, data } = QRCode.create(text, { errorCorrectionLevel: "M" }).modules;
    return { size, bits: Array.from(data, v => (v ? "1" : "0")).join("") };
  } catch {
    return undefined;
  }
};
import { formatDistance, formatMinutes, getTransitProvider, isCurrentLocation, planSchoolTrip } from "@/utils/transit/plan";

/**
 * Snapshot sent to the Apple Watch. Dates are epoch seconds. Keep it small:
 * it travels as a WatchConnectivity application context.
 */
export interface WatchSnapshot {
  version: 1;
  updated: number;
  account: { name: string };
  courses: { id: string; name: string; room?: string; teacher?: string; color: string; start: number; end: number; canceled: boolean }[];
  tasks: { id: string; subject: string; emoji: string; color: string; title: string; due: number; done: boolean; ref?: string }[];
  grades: {
    average?: number;
    classAverage?: number;
    recent: { id: string; subject: string; emoji: string; color: string; title: string; value?: number; outOf: number; date: number }[];
  };
  menu: { date: number; lunch?: WatchMeal; dinner?: WatchMeal }[];
  cards: { id: string; label: string; amount: number; currency: string; lunchRemaining: number; qr?: string; qrMatrix?: { size: number; bits: string } }[];
  transit?: WatchTrip;
}
export interface WatchLine { code: string; color: string; textColor: string; mode: string }
export interface WatchTrip {
  isDeparture: boolean;
  leave: number;
  arrive: number;
  destination: string;
  lines: WatchLine[];
  disrupted?: "warning" | "blocking";
  alert?: string;
  steps: { kind: "walk" | "transit" | "wait"; time: number; minutes: number; title: string; detail?: string; line?: WatchLine }[];
}
export interface WatchMeal { [course: string]: { name: string; allergens?: string[] }[] }

const sec = (d: Date | number | undefined) => Math.floor(new Date(d ?? 0).getTime() / 1000);
const stripHtml = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

let lastSent = 0;

/** Collects what the watch shows and pushes it. Safe to call often: throttled, and a no-op without a paired watch. */
export async function syncWatch(force = false): Promise<void> {
  if (!watchIsSupported()) { return; }
  if (!force && Date.now() - lastSent < 30_000) { return; }
  const manager = getManager();
  if (!manager) { return; }
  lastSent = Date.now();

  const today = new Date();
  const guard = async <T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> => {
    try { return await fn(); } catch (e) { warn(`watch sync: ${label}: ${String(e)}`); return fallback; }
  };

  const [timetable, homeworks, menus, balances, periods] = await Promise.all([
    guard("timetable", () => manager.getWeeklyTimetable(getWeekNumberFromDate(today), today), []),
    guard("homeworks", () => manager.getHomeworks(getWeekNumberFromDate(today)), []),
    guard("menu", () => manager.getWeeklyCanteenMenu(today), []),
    guard("cards", () => manager.getCanteenBalances(), []),
    guard("periods", () => manager.getGradesPeriods(), []),
  ]);

  const startToday = new Date(today); startToday.setHours(0, 0, 0, 0);
  const courses = timetable
    .flatMap(day => day.courses)
    .filter(c => c.type === CourseType.LESSON && c.to.getTime() >= Date.now() - 3600_000)
    .sort((a, b) => a.from.getTime() - b.from.getTime())
    .slice(0, 24)
    .map(c => ({
      id: c.id,
      name: getSubjectName(c.subject),
      room: c.room,
      teacher: c.teacher,
      color: getSubjectColor(c.subject),
      start: sec(c.from),
      end: sec(c.to),
      canceled: c.status === CourseStatus.CANCELED,
    }));

  const tasks = homeworks
    .filter(h => !h.isDone && h.dueDate.getTime() >= startToday.getTime())
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
    .slice(0, 12)
    .map(h => ({
      id: h.id,
      subject: getSubjectName(h.subject),
      emoji: getSubjectEmoji(h.subject),
      color: getSubjectColor(h.subject),
      title: stripHtml(h.content).slice(0, 140),
      due: sec(h.dueDate),
      done: h.isDone,
      ref: (() => { const r = findManualRefs(h.content)[0]; return r ? formatRef(r) : undefined; })(),
    }));

  const grades: WatchSnapshot["grades"] = { recent: [] };
  const period = periods.length ? getCurrentPeriod(periods) : undefined;
  if (period) {
    const kidless = await guard("grades", async () => {
      const clientId = (period as { createdByAccount?: string }).createdByAccount ?? "";
      return await manager.getGradesForPeriod(period, clientId);
    }, undefined);
    if (kidless) {
      grades.average = kidless.studentOverall?.value;
      grades.classAverage = kidless.classAverage?.value;
      grades.recent = kidless.subjects
        .flatMap(s => (s.grades ?? []).map(g => ({ g, s })))
        .filter(({ g }) => g.givenAt)
        .sort((a, b) => new Date(b.g.givenAt!).getTime() - new Date(a.g.givenAt!).getTime())
        .slice(0, 10)
        .map(({ g, s }) => ({
          id: g.id,
          subject: getSubjectName(s.name),
          emoji: getSubjectEmoji(s.name),
          color: getSubjectColor(s.name),
          title: g.description || getSubjectName(s.name),
          value: g.studentScore?.disabled ? undefined : g.studentScore?.value,
          outOf: g.outOf?.value ?? 20,
          date: sec(g.givenAt),
        }));
    }
  }

  const meal = (m: unknown): WatchMeal | undefined => {
    if (!m) { return undefined; }
    const out: WatchMeal = {};
    for (const [k, v] of Object.entries(m as Record<string, { name: string; allergens?: string[] }[]>)) {
      if (Array.isArray(v) && v.length) { out[k] = v.map(f => ({ name: f.name, allergens: f.allergens })); }
    }
    return Object.keys(out).length ? out : undefined;
  };

  const cards: WatchSnapshot["cards"] = await Promise.all(balances.map(async b => {
    const qr = await guard("qr", async () => (await manager.getCanteenQRCodes(b.createdByAccount)).data, undefined);
    return {
      id: b.createdByAccount + b.label,
      label: b.label,
      amount: b.amount,
      currency: b.currency,
      lunchRemaining: b.lunchRemaining,
      qr,
      qrMatrix: qrMatrix(qr),
    };
  }));

  const transit = await guard("transit", () => nextTrip(timetable.flatMap(day => day.courses)), undefined);

  const snapshot: WatchSnapshot = {
    version: 1,
    updated: sec(Date.now()),
    account: { name: "" },
    courses,
    tasks,
    grades,
    menu: menus.map(m => ({ date: sec(m.date), lunch: meal(m.lunch), dinner: meal(m.dinner) })),
    cards,
    transit,
  };

  try {
    sendToWatch(JSON.stringify(snapshot));
  } catch (e) {
    error(`watch sync failed: ${String(e)}`, "syncWatch");
  }
}

/**
 * The trip the student makes next: to school before the first course of the
 * day, home after the last one, or to school for tomorrow's first course.
 */
async function nextTrip(all: { from: Date; to: Date; status?: CourseStatus; type?: CourseType }[]): Promise<WatchTrip | undefined> {
  const { accounts, lastUsedAccount } = useAccountStore.getState();
  const transport = accounts.find(a => a.id === lastUsedAccount)?.transport;
  if (!transport?.enabled || !transport.homeAddress || !transport.schoolAddress || !getTransitProvider(transport)) {
    return undefined;
  }

  const now = Date.now();
  const held = all
    .filter(c => c.type === CourseType.LESSON && c.status !== CourseStatus.CANCELED)
    .sort((a, b) => a.from.getTime() - b.from.getTime());
  const byDay = new Map<string, typeof held>();
  for (const c of held) {
    const key = c.from.toDateString();
    byDay.set(key, [...(byDay.get(key) ?? []), c]);
  }

  let target: { isDeparture: boolean; time: number } | undefined;
  for (const day of byDay.values()) {
    const first = day[0];
    const last = day[day.length - 1];
    if (first.from.getTime() > now) { target = { isDeparture: true, time: sec(first.from) }; break; }
    if (last.to.getTime() + 2 * 3600_000 > now && !isCurrentLocation(transport.homeAddress)) {
      target = { isDeparture: false, time: Math.max(sec(last.to), sec(now)) };
      break;
    }
  }
  if (!target) { return undefined; }
  // "Here" is only meaningful for a trip about to start.
  if (target.isDeparture && isCurrentLocation(transport.homeAddress) && target.time * 1000 - now > 12 * 3600_000) {
    return undefined;
  }

  const [journey] = await planSchoolTrip({ transport, isDeparture: target.isDeparture, targetTime: target.time, count: 1 });
  if (!journey) { return undefined; }

  const line = (l: { code: string; color: string; textColor: string; mode: string }): WatchLine =>
    ({ code: l.code, color: l.color, textColor: l.textColor, mode: l.mode });
  const worst = journey.disruptions.find(d => d.level === "blocking") ?? journey.disruptions.find(d => d.level === "warning");

  return {
    isDeparture: target.isDeparture,
    leave: journey.departure,
    arrive: journey.arrival,
    destination: (target.isDeparture ? transport.schoolAddress : transport.homeAddress)?.firstTitle ?? "",
    lines: journey.lines.map(line),
    disrupted: worst?.level === "info" ? undefined : (worst?.level as WatchTrip["disrupted"]),
    alert: worst ? `${worst.line ? `${worst.line} · ` : ""}${worst.title}`.slice(0, 160) : undefined,
    steps: journey.legs.map(leg => {
      const minutes = Math.max(1, Math.round(leg.duration / 60));
      if (leg.kind === "transit") {
        return {
          kind: "transit" as const,
          time: leg.departure,
          minutes,
          title: leg.from.name,
          detail: leg.line.direction ?? leg.to.name,
          line: line(leg.line),
        };
      }
      if (leg.kind === "walk") {
        return {
          kind: "walk" as const,
          time: leg.departure,
          minutes,
          title: leg.to.name,
          detail: [formatMinutes(leg.duration), formatDistance(leg.distance)].filter(Boolean).join(" · "),
        };
      }
      return { kind: "wait" as const, time: leg.departure, minutes, title: "" };
    }),
  };
}
