/* ============================================================
   YOUR 7 GALLERY PHOTOS — put the files in public/photos/
   Name them exactly: photo-1.jpg, photo-2.jpg ... photo-7.jpg
   They will appear automatically in Memories (no upload needed).
   Captions below are editable — change them to your words.
   ============================================================ */
export interface SeedPhoto {
  id: string;
  file: string; // in public/photos/
  caption: string;
  date: string; // YYYY-MM-DD — edit to the real date
  tag: string;
}

export const SEED_PHOTOS: SeedPhoto[] = [
  { id: "builtin-1", file: "photo-1.jpg", caption: "the quiet one — you asleep on my shoulder, and i didn't want to move", date: "2025-01-01", tag: "soft" },
  { id: "builtin-2", file: "photo-2.jpg", caption: "thumbs up for us — on our way somewhere together", date: "2025-01-01", tag: "us" },
  { id: "builtin-3", file: "photo-3.jpg", caption: "serious faces, red booth edition", date: "2025-01-01", tag: "silly" },
  { id: "builtin-4", file: "photo-4.jpg", caption: "that tilted smile i keep thinking about", date: "2025-01-01", tag: "smile" },
  { id: "builtin-5", file: "photo-5.jpg", caption: "duck face champion — you win, obviously", date: "2025-01-01", tag: "silly" },
  { id: "builtin-6", file: "photo-6.jpg", caption: "under the trees at night, just us", date: "2025-01-01", tag: "night" },
  { id: "builtin-7", file: "photo-7.jpg", caption: "that big smile — my favorite one", date: "2025-01-01", tag: "smile" },
];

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
