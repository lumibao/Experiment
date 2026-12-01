/* ============================================================
   OUR 10 GALLERY PHOTOS — files live in public/assets/images/
   photo-01.jpg … photo-10.jpg (the originals, unchanged).
   They appear automatically in Memories. Captions and dates
   below are editable: change the text here and rebuild.
   Dates come from each photo's EXIF / file name; empty = "kept always".
   ============================================================ */
export interface SeedPhoto {
  id: string;
  file: string; // in public/assets/images/
  caption: string;
  date: string; // YYYY-MM-DD, or "" when unknown
  tag: string;
}

const DEFAULT_CAPTION = "a favorite moment kept here ♡";

export const SEED_PHOTOS: SeedPhoto[] = [
  { id: "builtin-1", file: "photo-01.jpg", caption: "the quiet one — you asleep on my shoulder, and i didn't want to move", date: "2026-11-27", tag: "soft" },
  { id: "builtin-2", file: "photo-02.jpg", caption: "thumbs up for us — on our way somewhere together", date: "2026-11-13", tag: "us" },
  { id: "builtin-3", file: "photo-03.jpg", caption: "under the trees at night, just us", date: "2026-11-01", tag: "night" },
  { id: "builtin-4", file: "photo-04.jpg", caption: "serious faces, red booth edition", date: "", tag: "silly" },
  { id: "builtin-5", file: "photo-05.webp", caption: "that tilted smile i keep thinking about", date: "2026-10-14", tag: "smile" },
  { id: "builtin-6", file: "photo-06.jpg", caption: "that big smile — my favorite one", date: "2026-10-09", tag: "smile" },
  { id: "builtin-7", file: "photo-07.jpg", caption: DEFAULT_CAPTION, date: "2026-10-03", tag: "" },
  { id: "builtin-8", file: "photo-08.jpg", caption: DEFAULT_CAPTION, date: "2026-10-03", tag: "" },
  { id: "builtin-9", file: "photo-09.jpg", caption: DEFAULT_CAPTION, date: "", tag: "" },
  { id: "builtin-10", file: "photo-10.jpg", caption: DEFAULT_CAPTION, date: "", tag: "" },
];

// Captions you wrote earlier that don't clearly match a photo yet. Assign them if you want:
// "duck face champion — you win, obviously"

export const COMPETITION_KEY = "pocket_garden_competition_v1";

export interface CompetitionState {
  wins: Record<string, number>;
  draws: Record<string, number>;
  totalRounds: number;
  lastPair: [string, string] | null;
  streak: number;
  bestStreak: number;
}

export function loadCompetition(): CompetitionState {
  try {
    const raw = localStorage.getItem(COMPETITION_KEY);
    if (!raw) return { wins: {}, draws: {}, totalRounds: 0, lastPair: null, streak: 0, bestStreak: 0 };
    const p = JSON.parse(raw);
    return {
      wins: p.wins ?? {},
      draws: p.draws ?? {},
      totalRounds: p.totalRounds ?? 0,
      lastPair: p.lastPair ?? null,
      streak: p.streak ?? 0,
      bestStreak: p.bestStreak ?? 0,
    };
  } catch {
    return { wins: {}, draws: {}, totalRounds: 0, lastPair: null, streak: 0, bestStreak: 0 };
  }
}

export function saveCompetition(s: CompetitionState) {
  try { localStorage.setItem(COMPETITION_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}
