import type { GameId } from "./engine";

/**
 * Arcade progress lives in localStorage under its own key so it never touches
 * the memories, letters, or settings stores. Saves are versioned; unknown or
 * older shapes are migrated forward and never wiped.
 */
export const ARCADE_KEY = "pg:arcade:v1";
export const ARCADE_VERSION = 1;

export interface ArcadeState {
  version: number;
  best: Record<GameId, number>;
  plays: Record<GameId, number>;
  /** Achievement id -> ISO time it unlocked. */
  achievements: Record<string, string>;
}

export interface RunResult {
  game: GameId;
  score: number;
  flags: string[];
}

export interface Achievement {
  id: string;
  title: string;
  desc: string;
  test: (r: RunResult, state: ArcadeState) => boolean;
}

export const GAME_IDS: GameId[] = ["star", "fishing", "runner", "gem", "snake", "breaker", "mole"];

export const GAME_NAMES: Record<GameId, string> = {
  star: "Star Catcher",
  fishing: "Garden Fishing",
  runner: "Pixel Runner",
  gem: "Gem Match",
  snake: "Lantern Snake",
  breaker: "Star Breaker",
  mole: "Garden Whack",
};

export const ACHIEVEMENTS: Achievement[] = [
  { id: "first-play", title: "First Steps", desc: "Play any game once.", test: () => true },
  { id: "star-20", title: "Starlight", desc: "Score 20 in Star Catcher.", test: (r) => r.game === "star" && r.score >= 20 },
  { id: "fish-30", title: "Patient Angler", desc: "Score 30 in Garden Fishing.", test: (r) => r.game === "fishing" && r.score >= 30 },
  { id: "fish-golden", title: "Golden Hook", desc: "Land a golden fish.", test: (r) => r.game === "fishing" && r.flags.includes("golden") },
  { id: "runner-200", title: "Long Way Home", desc: "Run 200 m in Pixel Runner.", test: (r) => r.game === "runner" && r.score >= 200 },
  { id: "runner-jumps", title: "Quick Feet", desc: "Jump 10 times in one run.", test: (r) => r.game === "runner" && r.flags.includes("jumps10") },
  { id: "gem-500", title: "Gem Gardener", desc: "Score 500 in Gem Match.", test: (r) => r.game === "gem" && r.score >= 500 },
  { id: "gem-chain", title: "Chain Reaction", desc: "Trigger a cascade in Gem Match.", test: (r) => r.game === "gem" && r.flags.includes("chain") },
  { id: "lantern-12", title: "Lantern Keeper", desc: "Collect 12 lanterns in one Lantern Snake run.", test: (r) => r.game === "snake" && r.flags.includes("eat12") },
  { id: "breaker-200", title: "Brick Buster", desc: "Score 200 in Star Breaker.", test: (r) => r.game === "breaker" && r.score >= 200 },
  { id: "breaker-level3", title: "Third Level", desc: "Reach level 3 in Star Breaker.", test: (r) => r.game === "breaker" && r.flags.includes("level3") },
  { id: "breaker-combo", title: "On Fire", desc: "Break five bricks in a row in Star Breaker.", test: (r) => r.game === "breaker" && r.flags.includes("combo5") },
  { id: "mole-25", title: "Quick Gardener", desc: "Score 25 in Garden Whack.", test: (r) => r.game === "mole" && r.score >= 25 },
  { id: "mole-gold", title: "Golden Whack", desc: "Whack a golden mole.", test: (r) => r.game === "mole" && r.flags.includes("golden") },
  {
    id: "full-house",
    title: "Full House",
    desc: "Play every game in the arcade.",
    test: (_r, s) => GAME_IDS.every((g) => (s.plays[g] ?? 0) > 0),
  },
];

export function emptyArcade(): ArcadeState {
  const zero = () => Object.fromEntries(GAME_IDS.map((g) => [g, 0])) as Record<GameId, number>;
  return {
    version: ARCADE_VERSION,
    best: zero(),
    plays: zero(),
    achievements: {},
  };
}

/** Upgrade any stored shape to the current version without dropping data. */
export function migrateArcade(raw: unknown): ArcadeState {
  const base = emptyArcade();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<ArcadeState>;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
  for (const g of GAME_IDS) {
    base.best[g] = num(r.best?.[g]);
    base.plays[g] = num(r.plays?.[g]);
  }
  if (r.achievements && typeof r.achievements === "object") {
    for (const [id, when] of Object.entries(r.achievements)) {
      if (typeof when === "string") base.achievements[id] = when;
    }
  }
  return base;
}

export function loadArcade(): ArcadeState {
  try {
    const raw = localStorage.getItem(ARCADE_KEY);
    return raw ? migrateArcade(JSON.parse(raw)) : emptyArcade();
  } catch {
    return emptyArcade();
  }
}

export function saveArcade(state: ArcadeState) {
  try {
    localStorage.setItem(ARCADE_KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked: progress stays for this session */
  }
}

/** Apply a finished run. Returns the new state and the achievements it unlocked. */
export function recordRun(state: ArcadeState, result: RunResult): { state: ArcadeState; unlocked: Achievement[]; newBest: boolean } {
  const next: ArcadeState = {
    ...state,
    best: { ...state.best },
    plays: { ...state.plays, [result.game]: (state.plays[result.game] ?? 0) + 1 },
    achievements: { ...state.achievements },
  };
  const newBest = result.score > (state.best[result.game] ?? 0);
  if (newBest) next.best[result.game] = result.score;
  const unlocked: Achievement[] = [];
  for (const a of ACHIEVEMENTS) {
    if (next.achievements[a.id]) continue;
    if (a.test(result, next)) {
      next.achievements[a.id] = new Date().toISOString();
      unlocked.push(a);
    }
  }
  saveArcade(next);
  return { state: next, unlocked, newBest };
}
