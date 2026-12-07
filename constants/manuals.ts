export const SCHOOL_LEVELS = ["6e", "5e", "4e", "3e", "2nde", "1re", "Tle"] as const;
export type SchoolLevel = (typeof SCHOOL_LEVELS)[number];

export interface ManualInfo {
  id: string;
  title: string;
  subject: string;
  level: SchoolLevel;
  publisher: string;
  year?: number;
  /** Cover color, used to draw a cover: we never ship the publisher's artwork. */
  color: string;
  /** The publisher's own site for the book or collection (resources, digital manual). */
  website?: string;
  /** True when the user typed it in. */
  custom?: boolean;
}

/**
 * Textbooks offered when adding one. Kept short on purpose: anything else is
 * added by hand from the same screen.
 */
export const MANUAL_CATALOGUE: ManualInfo[] = [
  {
    id: "nathan-terre-des-lettres-4e-2017",
    title: "Terre des lettres",
    subject: "Français",
    level: "4e",
    publisher: "Nathan",
    year: 2017,
    color: "#2F6DB5",
    website: "https://terredeslettres.nathan.fr",
  },
];

/** Subject names as the school services spell them, to match homework to a textbook. */
export const SUBJECT_ALIASES: Record<string, string[]> = {
  "Français": ["francais", "français", "lettres"],
  "Mathématiques": ["mathematiques", "mathématiques", "maths"],
  "Histoire-Géographie": ["histoire", "geographie", "géographie", "hist-geo", "histoire-geo"],
  "Anglais": ["anglais", "lv1 anglais", "english"],
  "Espagnol": ["espagnol"],
  "Allemand": ["allemand"],
  "SVT": ["svt", "sciences de la vie"],
  "Physique-Chimie": ["physique", "chimie"],
  "Technologie": ["technologie"],
};
