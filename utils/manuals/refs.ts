import { SUBJECT_ALIASES } from "@/constants/manuals";

export interface ManualRef {
  page: number;
  /** "12 à 15", "3", "4, 5, 7" */
  exercises?: string;
}

const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/**
 * Finds the textbook pages a homework points at:
 * "Exercices 12 à 15 p. 143", "page 54 ex 3", "pp. 12-13", "p143 n°4 et 5".
 */
export const findManualRefs = (html: string): ManualRef[] => {
  const text = normalize(html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " "));
  const refs: ManualRef[] = [];
  const pageRe = /\b(?:p\.?|pp\.?|page?s?)\s*(\d{1,3})(?:\s*(?:-|a|et)\s*(\d{1,3}))?/g;
  const exRe = /\b(?:ex(?:ercices?)?\.?|n[°o]s?\.?|activites?)\s*(\d{1,3}(?:\s*(?:-|a|et|,)\s*\d{1,3})*)/g;

  const exercises = [...text.matchAll(exRe)].map(m => ({ at: m.index ?? 0, value: m[1].replace(/\s*a\s*/g, " à ").replace(/\s+/g, " ").trim() }));
  const pages = [...text.matchAll(pageRe)].filter(m => Number(m[1]) > 0);
  // Each exercise goes to the page mentioned closest to it, and only that one.
  const owner = exercises.map(e => {
    const best = pages
      .map((m, i) => ({ i, d: Math.abs((m.index ?? 0) - e.at) }))
      .sort((a, b) => a.d - b.d)[0];
    return best && best.d < 40 ? best.i : -1;
  });
  pages.forEach((m, i) => {
    const page = Number(m[1]);
    const ex = exercises.find((_, j) => owner[j] === i);
    refs.push({ page, exercises: ex?.value });
    if (m[2]) {
      const to = Number(m[2]);
      for (let p = page + 1; p <= to && p - page < 6; p++) { refs.push({ page: p }); }
    }
  });
  return refs.filter((r, i) => refs.findIndex(o => o.page === r.page && o.exercises === r.exercises) === i);
};

/** Whether a homework's subject is the textbook's subject. */
export const subjectMatches = (homeworkSubject: string, manualSubject: string) => {
  const s = normalize(homeworkSubject);
  const aliases = SUBJECT_ALIASES[manualSubject] ?? [normalize(manualSubject)];
  return aliases.some(a => s.includes(normalize(a)));
};

export const formatRef = (ref: ManualRef) => (ref.exercises ? `p. ${ref.page} · ex. ${ref.exercises}` : `p. ${ref.page}`);
