import { CHAPTERS, MAP_H, MAP_W, TOTAL_SHARDS, type Chapter, type EventDef } from "./world";

export type Dir = "up" | "down" | "left" | "right";
export const DIRS: Record<Dir, [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};
/** Seconds between tile steps while a direction is held. */
export const MOVE_S = 0.14;
export const HEROINE_NAME_MAX = 12;

/** Everything needed to resume a game. Stored in the save file. */
export interface Snapshot {
  chapter: number;
  x: number;
  y: number;
  collected: string[];
  keys: number;
  shards: number;
  flags: string[];
  plateSeq: number;
}

export interface Dialogue {
  speaker: string;
  lines: string[];
  i: number;
}

export interface Game {
  name: string;
  chapter: number;
  x: number;
  y: number;
  /** Previous tile, used to animate the step. */
  fromX: number;
  fromY: number;
  /** 0 → 1 while the last step animates. */
  moveT: number;
  collected: Set<string>;
  keys: number;
  shards: number;
  flags: Set<string>;
  plateSeq: number;
  checkpoint: Snapshot;
  dialogue: Dialogue | null;
  toast: { text: string; t: number } | null;
  /** Seconds left on the chapter title card. */
  card: number;
  ending: boolean;
  cooldown: number;
  /** Recent tiles the companion follows along. */
  trail: Array<[number, number]>;
  /** Set when the screen should redraw its overlays. */
  dirty: boolean;
  time: number;
}

export type Effect =
  | { type: "save" }
  | { type: "shard"; x?: number; y?: number }
  | { type: "chapter" }
  | { type: "splash" }
  | { type: "ending" }
  | { type: "tap" };

export function chapterOf(g: Game): Chapter {
  return CHAPTERS[g.chapter];
}

export function eventAt(ch: Chapter, x: number, y: number): EventDef | undefined {
  return ch.events.find((e) => e.x === x && e.y === y);
}

export function snapshotOf(g: Game): Snapshot {
  return {
    chapter: g.chapter,
    x: g.x,
    y: g.y,
    collected: [...g.collected],
    keys: g.keys,
    shards: g.shards,
    flags: [...g.flags],
    plateSeq: g.plateSeq,
  };
}

function applySnapshot(g: Game, s: Snapshot) {
  g.chapter = s.chapter;
  g.x = s.x;
  g.y = s.y;
  g.fromX = s.x;
  g.fromY = s.y;
  g.moveT = 1;
  g.collected = new Set(s.collected);
  g.keys = s.keys;
  g.shards = s.shards;
  g.flags = new Set(s.flags);
  g.plateSeq = s.plateSeq;
  g.trail = [[s.x, s.y]];
}

function baseGame(name: string): Game {
  const ch = CHAPTERS[0];
  const game: Game = {
    name,
    chapter: 0,
    x: ch.start[0],
    y: ch.start[1],
    fromX: ch.start[0],
    fromY: ch.start[1],
    moveT: 1,
    collected: new Set(),
    keys: 0,
    shards: 0,
    flags: new Set(),
    plateSeq: 0,
    checkpoint: { chapter: 0, x: ch.start[0], y: ch.start[1], collected: [], keys: 0, shards: 0, flags: [], plateSeq: 0 },
    dialogue: null,
    toast: null,
    card: 2.6,
    ending: false,
    cooldown: 0,
    trail: [[ch.start[0], ch.start[1]]],
    dirty: true,
    time: 0,
  };
  game.checkpoint = snapshotOf(game);
  return game;
}

/** A brand-new expedition for this heroine name. */
export function newGame(name: string): Game {
  return baseGame(cleanName(name));
}

/** Resume from a saved snapshot. The checkpoint is the snapshot of the last checkpoint. */
export function resumeGame(name: string, current: Snapshot, checkpoint: Snapshot): Game {
  const g = baseGame(cleanName(name));
  applySnapshot(g, current);
  g.checkpoint = checkpoint;
  g.card = 0;
  return g;
}

export function cleanName(raw: string): string {
  const t = raw.replace(/\s+/g, " ").trim().slice(0, HEROINE_NAME_MAX);
  return t.length > 0 ? t : "Captain";
}

function fill(line: string, g: Game): string {
  return line.replace(/\{name\}/g, g.name);
}

function openDialogue(g: Game, speaker: string, lines: string[]) {
  g.dialogue = { speaker, lines: lines.map((l) => fill(l, g)), i: 0 };
  g.dirty = true;
}

function toast(g: Game, text: string) {
  g.toast = { text, t: 2.6 };
  g.dirty = true;
}

/** Advance the open dialogue. Returns true if a dialogue was open. */
export function advanceDialogue(g: Game): boolean {
  if (!g.dialogue) return false;
  g.dialogue.i += 1;
  if (g.dialogue.i >= g.dialogue.lines.length) {
    const done = g.dialogue;
    g.dialogue = null;
    if (done.speaker === "Hatsuki" && !g.flags.has("joined")) {
      g.flags.add("joined");
      toast(g, "Hatsuki joined the expedition.");
    }
  }
  g.dirty = true;
  return true;
}

export function update(g: Game, dt: number) {
  g.time += dt;
  g.cooldown = Math.max(0, g.cooldown - dt);
  g.moveT = Math.min(1, g.moveT + dt / MOVE_S);
  if (g.toast) {
    g.toast.t -= dt;
    if (g.toast.t <= 0) {
      g.toast = null;
      g.dirty = true;
    }
  }
  if (g.card > 0) {
    g.card = Math.max(0, g.card - dt);
    if (g.card === 0) g.dirty = true;
  }
}

/** The tile that is in the way, or null when the tile can be walked on. */
function obstacleKind(g: Game, ch: Chapter, x: number, y: number, c: string): "wall" | "talk" | "gate" | "bridge" | null {
  const ev = eventAt(ch, x, y);
  if (c === "#" || c === "T") return "wall";
  if (c === "N") {
    if (!ev) return "wall";
    // Once Hatsuki has joined, his intro spot is open ground.
    if (ev.speaker === "Hatsuki" && g.flags.has("joined")) return null;
    return "talk";
  }
  if (c === "G" && !g.flags.has(openKey(g, x, y))) return "gate";
  if (c === "B" && !g.flags.has(openKey(g, x, y))) return "bridge";
  return null;
}

export function openKey(g: Game, x: number, y: number) {
  return `open:${g.chapter}:${x},${y}`;
}

/** One tile step in a direction. Returns effects for the screen to act on. */
export function tryStep(g: Game, dir: Dir): Effect[] {
  const effects: Effect[] = [];
  if (g.dialogue || g.ending || g.cooldown > 0) return effects;
  const ch = chapterOf(g);
  const [dx, dy] = DIRS[dir];
  const tx = g.x + dx;
  const ty = g.y + dy;
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return effects;
  const c = ch.rows[ty][tx];
  const ev = eventAt(ch, tx, ty);
  g.cooldown = MOVE_S * 0.9;

  const block = obstacleKind(g, ch, tx, ty, c);
  if (block === "wall") return effects;

  if (block === "talk") {
    if (ev?.lines) openDialogue(g, ev.speaker ?? "Hatsuki", ev.lines);
    effects.push({ type: "tap" });
    return effects;
  }

  if (block === "gate" && ev) {
    const need = ev.keys ?? 0;
    if (g.keys >= need) {
      g.flags.add(openKey(g, tx, ty));
      g.dirty = true;
      effects.push({ type: "tap" });
      if (ev.lines) openDialogue(g, "Gate", ev.lines);
      else toast(g, "The gate opens.");
      effects.push({ type: "save" });
    } else {
      toast(g, `Locked. It needs ${need} lantern pieces (you have ${g.keys}).`);
    }
    return effects;
  }

  if (block === "bridge") {
    toast(g, "The bridge is still in pieces. Solve the mural first.");
    return effects;
  }

  if (ev?.kind === "exit") {
    const need = ev.need ?? 0;
    if (g.shards < need) {
      toast(g, `Not yet. We still need ${need - g.shards} more shard${need - g.shards === 1 ? "" : "s"}.`);
      return effects;
    }
    advanceChapter(g, effects);
    return effects;
  }

  // Walkable: move.
  g.fromX = g.x;
  g.fromY = g.y;
  g.x = tx;
  g.y = ty;
  g.moveT = 0;
  g.trail.push([tx, ty]);
  if (g.trail.length > 6) g.trail.shift();
  g.dirty = true;
  onArrive(g, ch, c, ev, effects);
  return effects;
}

function onArrive(g: Game, ch: Chapter, c: string, ev: EventDef | undefined, effects: Effect[]) {
  if (c === "~") {
    applySnapshot(g, g.checkpoint);
    g.dirty = true;
    toast(g, "Splash! Back to the last checkpoint.");
    effects.push({ type: "splash" });
    return;
  }
  if (!ev) return;
  const id = `${g.chapter}:${ev.x},${ev.y}`;
  switch (ev.kind) {
    case "shard":
      if (!g.collected.has(id)) {
        g.collected.add(id);
        g.shards += 1;
        toast(g, `Star shard ${g.shards}/${TOTAL_SHARDS}`);
        effects.push({ type: "shard", x: ev?.x, y: ev?.y });
      }
      break;
    case "key":
      if (!g.collected.has(id)) {
        g.collected.add(id);
        g.keys += 1;
        toast(g, `Lantern piece found (${g.keys}/2)`);
        effects.push({ type: "shard", x: ev?.x, y: ev?.y });
      }
      break;
    case "checkpoint":
      g.checkpoint = snapshotOf(g);
      toast(g, "Checkpoint saved.");
      effects.push({ type: "save" });
      break;
    case "plate":
      handlePlate(g, ch, ev, effects);
      break;
    default:
      break;
  }
}

function handlePlate(g: Game, ch: Chapter, ev: EventDef, effects: Effect[]) {
  const order = ev.order ?? 0;
  if (order <= g.plateSeq) return; // already pressed in this run
  if (order === g.plateSeq + 1) {
    g.plateSeq += 1;
    if (g.plateSeq === 3) {
      for (let y = 0; y < MAP_H; y++) {
        for (let x = 0; x < MAP_W; x++) {
          if (ch.rows[y][x] === "B") g.flags.add(openKey(g, x, y));
        }
      }
      openDialogue(g, "Hatsuki", ["The bridge rises! The mural was right.", "Next time, {name}, I read the mural out loud first."]);
      effects.push({ type: "shard", x: ev?.x, y: ev?.y });
      effects.push({ type: "save" });
    } else {
      toast(g, `Plate ${g.plateSeq} of 3.`);
      effects.push({ type: "tap" });
    }
    return;
  }
  g.plateSeq = 0;
  toast(g, "Wrong plate. They all reset. Start again at one.");
  effects.push({ type: "tap" });
}

function advanceChapter(g: Game, effects: Effect[]) {
  const ch = chapterOf(g);
  if (ch.final) {
    g.ending = true;
    g.dirty = true;
    effects.push({ type: "ending" });
    return;
  }
  g.chapter += 1;
  const next = chapterOf(g);
  g.x = next.start[0];
  g.y = next.start[1];
  g.fromX = g.x;
  g.fromY = g.y;
  g.moveT = 1;
  g.plateSeq = 0;
  g.trail = [[g.x, g.y]];
  g.checkpoint = snapshotOf(g);
  g.card = 2.6;
  g.dirty = true;
  effects.push({ type: "chapter" }, { type: "save" });
}

/** Where the companion stands this frame: two steps behind the heroine. */
export function companionTile(g: Game): [number, number] {
  const t = g.trail;
  if (t.length >= 2) return t[t.length - 2];
  return [g.x - 1, g.y];
}

export function isFinalChapter(g: Game) {
  return chapterOf(g).final === true;
}
