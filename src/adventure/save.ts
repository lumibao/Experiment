import type { Snapshot } from "./engine";
import { CHAPTERS, MAP_H, MAP_W } from "./world";

/**
 * The adventure save lives under its own key and never touches memories,
 * letters, settings, or the arcade. Version 1 is the only shape today.
 * A new expedition copies the old save under a backup key first.
 */
export const ADVENTURE_KEY = "pg:adventure:v1";
export const ADVENTURE_BACKUP_PREFIX = "pg:adventure:backup:";
export const ADVENTURE_VERSION = 1;

export interface AdventureSave {
  version: 1;
  name: string;
  current: Snapshot;
  checkpoint: Snapshot;
  completed: boolean;
  updatedAt: string;
}

const isInt = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;

function isSnapshot(v: unknown): v is Snapshot {
  if (!v || typeof v !== "object") return false;
  const s = v as Snapshot;
  return (
    isInt(s.chapter, 0, CHAPTERS.length - 1) &&
    isInt(s.x, 0, MAP_W - 1) &&
    isInt(s.y, 0, MAP_H - 1) &&
    Array.isArray(s.collected) && s.collected.every((c) => typeof c === "string") &&
    isInt(s.keys, 0, 9) &&
    isInt(s.shards, 0, 99) &&
    Array.isArray(s.flags) && s.flags.every((f) => typeof f === "string") &&
    isInt(s.plateSeq, 0, 3)
  );
}

/** Upgrade or validate a stored save. Returns null when the data is not understood. */
export function migrateAdventure(raw: unknown): AdventureSave | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<AdventureSave> & { version?: unknown };
  // Version 1 is the current shape; older or newer shapes are not guessed at.
  if (r.version !== ADVENTURE_VERSION) return null;
  if (typeof r.name !== "string" || r.name.trim().length === 0 || r.name.length > 40) return null;
  if (!isSnapshot(r.current) || !isSnapshot(r.checkpoint)) return null;
  return {
    version: 1,
    name: r.name.trim().slice(0, 12),
    current: r.current,
    checkpoint: r.checkpoint,
    completed: r.completed === true,
    updatedAt: typeof r.updatedAt === "string" ? r.updatedAt : new Date(0).toISOString(),
  };
}

export function loadAdventure(): AdventureSave | null {
  try {
    const raw = localStorage.getItem(ADVENTURE_KEY);
    return raw ? migrateAdventure(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveAdventure(save: AdventureSave): boolean {
  try {
    localStorage.setItem(ADVENTURE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

/** Copy the current save under a backup key before a new expedition replaces it. */
export function backupExistingSave() {
  try {
    const raw = localStorage.getItem(ADVENTURE_KEY);
    if (raw) localStorage.setItem(`${ADVENTURE_BACKUP_PREFIX}${Date.now()}`, raw);
  } catch {
    /* storage unavailable: nothing to back up */
  }
}

