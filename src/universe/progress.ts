/**
 * What you have found in Our Little Universe. Saved on this phone only. Worlds open as you
 * visit the ones before them. Nothing is locked behind a puzzle or a timer.
 */
import { ACHIEVEMENT_DEFS, ALL_ITEMS, SECRET_SPOTS, WORLDS, worldById, type WorldId } from "./data";

export const UNIVERSE_KEY = "pg:universe:v1";

export interface UniverseProgress {
  version: 1;
  visited: WorldId[];
  found: string[];
  moved: boolean;
  finalSeen: boolean;
  /** Hidden spots that were found. Kept apart from `found`, so the nine memories are unchanged. */
  secrets: string[];
}

export const emptyProgress = (): UniverseProgress => ({ version: 1, visited: [], found: [], moved: false, finalSeen: false, secrets: [] });

const KNOWN_WORLDS = new Set<string>(WORLDS.map((w) => w.id));
const KNOWN_ITEMS = new Set<string>(ALL_ITEMS.map((i) => i.id));
const KNOWN_SECRETS = new Set<string>(SECRET_SPOTS.map((s) => s.id));
const uniq = <T,>(a: T[]) => Array.from(new Set(a));

export function loadProgress(raw: string | null): UniverseProgress {
  if (!raw) return emptyProgress();
  try {
    const p = JSON.parse(raw) as Partial<UniverseProgress>;
    return {
      version: 1,
      visited: Array.isArray(p.visited) ? uniq(p.visited.filter((x): x is WorldId => typeof x === "string" && KNOWN_WORLDS.has(x))) : [],
      found: Array.isArray(p.found) ? uniq(p.found.filter((x): x is string => typeof x === "string" && KNOWN_ITEMS.has(x))) : [],
      moved: p.moved === true,
      finalSeen: p.finalSeen === true,
      // Saves from before secrets existed simply have none.
      secrets: Array.isArray(p.secrets) ? uniq(p.secrets.filter((x): x is string => typeof x === "string" && KNOWN_SECRETS.has(x))) : [],
    };
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(p: UniverseProgress): void {
  try {
    localStorage.setItem(UNIVERSE_KEY, JSON.stringify(p));
  } catch {
    // Storage full or blocked: progress lasts for this visit.
  }
}

export function markVisited(p: UniverseProgress, id: WorldId): UniverseProgress {
  if (p.visited.includes(id)) return p;
  return { ...p, visited: [...p.visited, id] };
}

/** Records a found item. Finding the same item twice changes nothing. */
export function markFound(p: UniverseProgress, id: string): { progress: UniverseProgress; isNew: boolean } {
  if (!KNOWN_ITEMS.has(id) || p.found.includes(id)) return { progress: p, isNew: false };
  return { progress: { ...p, found: [...p.found, id] }, isNew: true };
}

/** Records a hidden spot. Finding the same one twice changes nothing. */
export function markSecret(p: UniverseProgress, id: string): { progress: UniverseProgress; isNew: boolean } {
  if (!KNOWN_SECRETS.has(id) || p.secrets.includes(id)) return { progress: p, isNew: false };
  return { progress: { ...p, secrets: [...p.secrets, id] }, isNew: true };
}

export function markMoved(p: UniverseProgress): UniverseProgress {
  return p.moved ? p : { ...p, moved: true };
}

export function markFinalSeen(p: UniverseProgress): UniverseProgress {
  return p.finalSeen ? p : { ...p, finalSeen: true };
}

export interface OpenState {
  open: boolean;
  /** Plain words for the locked state, naming what is still needed. */
  reason: string;
}

export function worldState(id: WorldId, p: UniverseProgress): OpenState {
  const need = worldById(id).needs.filter((n) => !p.visited.includes(n));
  if (need.length === 0) return { open: true, reason: "" };
  const names = need.map((n) => worldById(n).name);
  return { open: false, reason: `Visit ${names.join(", ")} first.` };
}

export function isFinalOpen(p: UniverseProgress): boolean {
  return worldState("final", p).open;
}

/** Items found in a world, in the order they are defined. */
export function foundIn(p: UniverseProgress, world: "beginning" | "observatory") {
  return ALL_ITEMS.filter((i) => i.world === world).map((i) => ({ item: i, found: p.found.includes(i.id) }));
}

export interface Achievement {
  id: string;
  title: string;
  detail: string;
  done: boolean;
}

export function achievements(p: UniverseProgress): Achievement[] {
  const lightsDone = ALL_ITEMS.filter((i) => i.world === "beginning").every((i) => p.found.includes(i.id));
  const starsDone = ALL_ITEMS.filter((i) => i.world === "observatory").every((i) => p.found.includes(i.id));
  const others: WorldId[] = ["archive", "garden", "observatory", "library", "beginning"];
  const doneFor: Record<string, boolean> = {
    "first-steps": p.moved,
    "first-light": lightsDone,
    "full-sky": starsDone,
    "every-world": others.every((w) => p.visited.includes(w)),
    kept: p.found.length === ALL_ITEMS.length,
    "last-page": p.finalSeen,
    "off-the-path": SECRET_SPOTS.every((s) => p.secrets.includes(s.id)),
  };
  return ACHIEVEMENT_DEFS.map((a) => ({ ...a, done: doneFor[a.id] ?? false }));
}

/**
 * One line for the map: where to go next. It names only worlds, so it never needs new words.
 * Worlds open in the order the map shows them, so the first unvisited open world is the next step.
 */
export function nextObjective(p: UniverseProgress): string {
  if (p.visited.length === 0) return "Start in The Beginning.";
  const next = WORLDS.find((w) => w.id !== "final" && !p.visited.includes(w.id) && worldState(w.id, p).open);
  if (next) return `Next: ${next.name}.`;
  if (isFinalOpenFor(p) && !p.finalSeen) return "The last page is open.";
  return "Everything is open. Look around once more.";
}

function isFinalOpenFor(p: UniverseProgress): boolean {
  return worldState("final", p).open;
}
