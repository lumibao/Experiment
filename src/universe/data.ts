/**
 * Our Little Universe: the worlds, what can be found in them, and the words they show.
 *
 * Every line that is shown as a memory is taken from text you already wrote in this app
 * (the Messages script and the home screen). Nothing here invents a memory, a date, or a photo.
 * Atmosphere lines (world names and short moods) are scenery, not events.
 */
import { SCRIPT } from "../messagesToYou/script";
import { HOME_GREETING, HOME_GREETING_SUB } from "../content";
import type { AppId } from "../types";

export type WorldId = "beginning" | "archive" | "garden" | "observatory" | "library" | "final";
export type Tone = "dawn" | "dusk" | "amber" | "garden" | "space" | "plum" | "aurora";

export interface WorldDef {
  id: WorldId;
  no: string;
  name: string;
  mood: string;
  tone: Tone;
  /** Opens its own explorable scene in this app. */
  scene: boolean;
  /** Opens an existing app on the phone instead. */
  portal?: AppId;
  /** Position on the star map, percent of the map area. */
  map: { x: number; y: number };
  /** Worlds that must be visited first. */
  needs: WorldId[];
}

export const WORLDS: WorldDef[] = [
  { id: "beginning", no: "01", name: "The Beginning", mood: "where our story starts", tone: "dawn", scene: true, map: { x: 50, y: 74 }, needs: [] },
  { id: "archive", no: "02", name: "The Memory Archive", mood: "pictures and small days", tone: "amber", scene: false, portal: "memories", map: { x: 18, y: 60 }, needs: ["beginning"] },
  { id: "garden", no: "03", name: "The Mystery Garden", mood: "flowers that keep secrets", tone: "garden", scene: false, portal: "mystery", map: { x: 82, y: 60 }, needs: ["beginning"] },
  { id: "observatory", no: "04", name: "The Celestial Observatory", mood: "stars that remember", tone: "space", scene: true, map: { x: 22, y: 28 }, needs: ["beginning"] },
  { id: "library", no: "05", name: "The Ancient Library", mood: "letters on quiet shelves", tone: "plum", scene: false, portal: "documents", map: { x: 78, y: 28 }, needs: ["beginning"] },
  {
    id: "final",
    no: "06",
    name: "The Final Destination",
    mood: "the last page",
    tone: "aurora",
    scene: false,
    map: { x: 50, y: 19 },
    needs: ["beginning", "observatory", "archive", "garden", "library"],
  },
];

export const worldById = (id: WorldId): WorldDef => {
  const w = WORLDS.find((x) => x.id === id);
  if (!w) throw new Error(`unknown world ${id}`);
  return w;
};

export interface UniverseItem {
  id: string;
  world: "beginning" | "observatory";
  title: string;
  text: string;
  /** Position inside the scene, percent. */
  x: number;
  y: number;
}

const scriptLine = (id: string): string => {
  const m = SCRIPT.find((s) => s.id === id);
  if (!m) throw new Error(`script line ${id} is missing`);
  return m.text;
};

/** Three lights in The Beginning. The first is the greeting, the second the invitation, the third the date. */
export const LIGHTS: UniverseItem[] = [
  { id: "light-greeting", world: "beginning", title: "A small light", text: HOME_GREETING, x: 24, y: 40 },
  { id: "light-invite", world: "beginning", title: "A second light", text: HOME_GREETING_SUB, x: 76, y: 50 },
  { id: "light-since", world: "beginning", title: "The first date", text: "Together since February 25, 2024.", x: 46, y: 22 },
];

/** Six stars in the Observatory. Each one shows a line from your Messages, in the order it was written. */
export const STARS: UniverseItem[] = [
  { id: "star-1", world: "observatory", title: "First star", text: scriptLine("m06"), x: 16, y: 30 },
  { id: "star-2", world: "observatory", title: "Second star", text: scriptLine("m09"), x: 33, y: 19 },
  { id: "star-3", world: "observatory", title: "Third star", text: scriptLine("m10"), x: 50, y: 34 },
  { id: "star-4", world: "observatory", title: "Fourth star", text: scriptLine("m14"), x: 68, y: 20 },
  { id: "star-5", world: "observatory", title: "Fifth star", text: scriptLine("m13"), x: 83, y: 37 },
  { id: "star-6", world: "observatory", title: "The last star", text: scriptLine("f05"), x: 60, y: 56 },
];

export const ALL_ITEMS: UniverseItem[] = [...LIGHTS, ...STARS];

/**
 * A hidden spot. Standing near it reveals a glint, and it is kept in the journal's secrets,
 * not among the nine memories, so the journal count stays the same. It has no text of its own.
 */
export interface SecretSpot {
  id: string;
  world: "beginning";
  x: number;
  y: number;
  /** How close, in percent of the scene, before the glint is found. */
  radius: number;
}

export const SECRET_SPOTS: SecretSpot[] = [
  { id: "glint-by-the-hill", world: "beginning", x: 55, y: 15, radius: 6 },
];

export const FINAL_EDITION = "34 MONTHS — STILL YOU, ALWAYS YOU.";
export const FINAL_LINE = scriptLine("f05");
export const FINAL_LETTER_LABEL = "Open my letter";

export interface SceneDef {
  start: { x: number; y: number };
  /** Solid shapes the character cannot walk through, percent of the scene. */
  blockers: Array<{ x: number; y: number; w: number; h: number; kind: "hill" | "rock" | "dome" }>;
  items: UniverseItem[];
  petals: boolean;
  constellation: boolean;
}

export const SCENES: Record<"beginning" | "observatory", SceneDef> = {
  beginning: {
    start: { x: 50, y: 78 },
    blockers: [
      { x: 60, y: 8, w: 34, h: 18, kind: "hill" },
      { x: 0, y: 70, w: 14, h: 30, kind: "rock" },
      { x: 84, y: 76, w: 16, h: 24, kind: "rock" },
    ],
    items: LIGHTS,
    petals: true,
    constellation: false,
  },
  observatory: {
    start: { x: 50, y: 82 },
    blockers: [{ x: 40, y: 86, w: 20, h: 12, kind: "dome" }],
    items: STARS,
    petals: false,
    constellation: true,
  },
};

/** Order the stars are joined in when the constellation is drawn. */
export const CONSTELLATION_ORDER = STARS.map((s) => s.id);

/** Achievements are for the things you did, not for memories. Their text stays plain. */
export const ACHIEVEMENT_DEFS: Array<{ id: string; title: string; detail: string }> = [
  { id: "first-steps", title: "First steps", detail: "Walk around a world." },
  { id: "first-light", title: "First light", detail: "Find all three lights in The Beginning." },
  { id: "full-sky", title: "Full sky", detail: "Find all six stars in the Observatory." },
  { id: "every-world", title: "Every world", detail: "Visit the four worlds before the last one." },
  { id: "kept", title: "Everything kept", detail: "Fill the journal with all nine memories." },
  { id: "last-page", title: "The last page", detail: "Reach the Final Destination." },
  { id: "off-the-path", title: "Off the path", detail: "Find the glint hidden in The Beginning." },
];

