import { getWeekNumberFromDate } from "@/database/useHomework";
import { getManager } from "@/services/shared";
import { CourseStatus, CourseType } from "@/services/shared/timetable";
import { getCurrentPeriod } from "@/utils/grades/helper/period";
import { getSubjectColor } from "@/utils/subjects/colors";
import { getSubjectEmoji } from "@/utils/subjects/emoji";
import { getSubjectName } from "@/utils/subjects/name";
import { error, warn } from "@/utils/logger/logger";
import { sendToWatch, watchIsSupported } from "@/modules/papillon-watch";

/**
 * Snapshot sent to the Apple Watch. Dates are epoch seconds. Keep it small:
 * it travels as a WatchConnectivity application context.
 */
export interface WatchSnapshot {
  version: 1;
  updated: number;
  account: { name: string };
  courses: { id: string; name: string; room?: string; teacher?: string; color: string; start: number; end: number; canceled: boolean }[];
  tasks: { id: string; subject: string; emoji: string; color: string; title: string; due: number; done: boolean }[];
  grades: {
    average?: number;
    classAverage?: number;
    recent: { id: string; subject: string; emoji: string; color: string; title: string; value?: number; outOf: number; date: number }[];
  };
  menu: { date: number; lunch?: WatchMeal; dinner?: WatchMeal }[];
  cards: { id: string; label: string; amount: number; currency: string; lunchRemaining: number; qr?: string }[];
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

  const cards: WatchSnapshot["cards"] = await Promise.all(balances.map(async b => ({
    id: b.createdByAccount + b.label,
    label: b.label,
    amount: b.amount,
    currency: b.currency,
    lunchRemaining: b.lunchRemaining,
    qr: await guard("qr", async () => (await manager.getCanteenQRCodes(b.createdByAccount)).data, undefined),
  })));

  const snapshot: WatchSnapshot = {
    version: 1,
    updated: sec(Date.now()),
    account: { name: "" },
    courses,
    tasks,
    grades,
    menu: menus.map(m => ({ date: sec(m.date), lunch: meal(m.lunch), dinner: meal(m.dinner) })),
    cards,
  };

  try {
    sendToWatch(JSON.stringify(snapshot));
  } catch (e) {
    error(`watch sync failed: ${String(e)}`, "syncWatch");
  }
}
