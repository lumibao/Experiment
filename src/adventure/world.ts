/**
 * Hatsuki & the Starbound Expedition: map data.
 *
 * Tile legend (one char per tile, every row is 24 wide, 14 tall):
 *   .  grass        ,  stone path     F  flowers (walkable)
 *   #  stone wall   T  tree (blocked) ~  water: a splash sends you back to the checkpoint
 *   C  checkpoint   X  exit           N  blocked: talk to / read the thing you bump into
 *   G  lantern gate (opens with keys) B  bridge (opens when its puzzle is solved)
 *
 * Events sit on top of tiles and say what happens there.
 */

export const MAP_W = 24;
export const MAP_H = 14;
export const VIEW_TILES_W = 20;
export const VIEW_TILES_H = 11;
export const TOTAL_SHARDS = 10;

export type EventKind = "shard" | "key" | "plate" | "talk" | "gate" | "exit" | "checkpoint";

export interface EventDef {
  kind: EventKind;
  x: number;
  y: number;
  /** Talk/gate lines. `{name}` is replaced with the heroine's name. */
  speaker?: string;
  lines?: string[];
  /** Plate order in the puzzle (1, 2, 3). */
  order?: number;
  /** Keys needed to open a gate. */
  keys?: number;
  /** Shards needed (in total) to use an exit. */
  need?: number;
}

export interface Chapter {
  title: string;
  objective: string;
  start: [number, number];
  rows: string[];
  events: EventDef[];
  dark?: boolean;
  final?: boolean;
}

function build(fn: (x: number, y: number) => string): string[] {
  return Array.from({ length: MAP_H }, (_, y) =>
    Array.from({ length: MAP_W }, (_, x) => fn(x, y)).join(""),
  );
}

function put(rows: string[], x: number, y: number, ch: string): string[] {
  rows[y] = rows[y].slice(0, x) + ch + rows[y].slice(x + 1);
  return rows;
}

const border = (x: number, y: number) => x === 0 || y === 0 || x === MAP_W - 1 || y === MAP_H - 1;

/* Chapter 4: crystal caves. Crystal pillars in a lattice, so every path has a way around. */
const caveRows = build((x, y) =>
  border(x, y) || ((y === 4 || y === 8) && (x === 4 || x === 8 || x === 12 || x === 16 || x === 20)) ? "#" : ".",
);
put(caveRows, 10, 10, "N");
put(caveRows, 3, 11, "C");
put(caveRows, 18, 2, "C");
put(caveRows, 22, 6, "X");

/* Chapter 5: sky ruins. A chasm splits the level; only the bridge row crosses it. */
const ruinRows = build((x, y) => {
  if (border(x, y)) return "#";
  if (x >= 16 && x <= 18) return y === 7 ? "B" : "~";
  return ".";
});
put(ruinRows, 3, 2, "N");
put(ruinRows, 3, 11, "C");
put(ruinRows, 21, 9, "C");
put(ruinRows, 22, 7, "X");

/* Chapter 6: the garden at the Starbound Gate. */
const gardenRows = build((x, y) => {
  if (border(x, y)) return "#";
  return (x * 7 + y * 3) % 11 === 0 ? "F" : ".";
});
put(gardenRows, 7, 3, "T");
put(gardenRows, 12, 11, "T");
put(gardenRows, 18, 4, "T");
put(gardenRows, 9, 5, "N");
put(gardenRows, 14, 9, "N");
put(gardenRows, 5, 7, "C");
put(gardenRows, 21, 7, "X");

export const CHAPTERS: Chapter[] = [
  {
    title: "Landing Meadow",
    objective: "Find 2 star shards",
    start: [2, 7],
    rows: [
      "########################",
      "#......................#",
      "#..TT.........TT.......#",
      "#.........N............#",
      "#......................#",
      "#.....~~~~.............#",
      "#.....~~~~..........C..#",
      "#...N..................#",
      "#......................#",
      "#...........TT.........#",
      "#..........TT.........X#",
      "#......................#",
      "#......................#",
      "########################",
    ],
    events: [
      {
        kind: "talk", x: 4, y: 7, speaker: "Hatsuki",
        lines: [
          "Morning, {name}! Bad news: the star compass is in pieces.",
          "Good news: I found the map. Bad news: it's upside down.",
          "We need two star shards to fix the compass. Let's go!",
        ],
      },
      { kind: "talk", x: 10, y: 3, speaker: "Sign", lines: ["LANDING MEADOW", "We landed here last night. Please don't trust the pond."] },
      { kind: "shard", x: 8, y: 2 },
      { kind: "shard", x: 19, y: 11 },
      { kind: "checkpoint", x: 20, y: 6 },
      { kind: "exit", x: 22, y: 10, need: 2 },
    ],
  },
  {
    title: "Glowing Woods",
    objective: "Find 2 lantern pieces for the gate, then 2 shards",
    start: [2, 7],
    rows: [
      "########################",
      "#.T....T.....T#........#",
      "#.....T.......#........#",
      "#..N..........#........#",
      "#.TT.........T#........#",
      "#..........C..#........#",
      "#.............G......X.#",
      "#.............#........#",
      "#.TT..........#...T....#",
      "#...........T.#........#",
      "#.T........TT.#.......C#",
      "#..........T..#........#",
      "#.............#........#",
      "########################",
    ],
    events: [
      { kind: "talk", x: 3, y: 3, speaker: "Sign", lines: ["GLOWING WOODS", "The lantern gate needs two lantern pieces. Somebody hid them very well."] },
      { kind: "key", x: 3, y: 2 },
      { kind: "key", x: 9, y: 9 },
      { kind: "checkpoint", x: 11, y: 5 },
      {
        kind: "gate", x: 14, y: 6, keys: 2,
        lines: ["Click! The gate opens.", "Hatsuki: 'Nice find! I was about to say I found them, but I didn't.'"],
      },
      { kind: "shard", x: 17, y: 3 },
      { kind: "shard", x: 20, y: 9 },
      { kind: "checkpoint", x: 22, y: 10 },
      { kind: "exit", x: 21, y: 6, need: 4 },
    ],
  },
  {
    title: "River of Lanterns",
    objective: "Cross the stepping stones and find 2 shards",
    start: [1, 7],
    rows: [
      "########################",
      "#.........~~~~.........#",
      "#.........~~~~.........#",
      "#.........~~~~.........#",
      "#.........~,,,.........#",
      "#.........~,~~.........#",
      "#.........~,~~.........#",
      "#.........,,~~........X#",
      "#.........~~~~.........#",
      "#.........~~~~.........#",
      "#....N....~~~~.........#",
      "#.........~~~~.........#",
      "#.........~~~~.........#",
      "########################",
    ],
    events: [
      { kind: "talk", x: 5, y: 10, speaker: "Sign", lines: ["STEPPING STONES", "Only the stones are safe. Please don't swim. The lanterns are watching."] },
      { kind: "checkpoint", x: 7, y: 7 },
      { kind: "shard", x: 4, y: 4 },
      { kind: "checkpoint", x: 16, y: 4 },
      { kind: "shard", x: 18, y: 10 },
      { kind: "exit", x: 22, y: 7, need: 6 },
    ],
  },
  {
    title: "Crystal Caves",
    objective: "Find 2 shards in the dark. Your lantern shows a small circle",
    start: [2, 6],
    dark: true,
    rows: caveRows,
    events: [
      {
        kind: "talk", x: 10, y: 10, speaker: "Lantern",
        lines: [
          "The crystals hum when a shard is near.",
          "Hatsuki says he's not scared. The humming is just loud.",
          "Stay close to the lantern, {name}. Teamwork, remember?",
        ],
      },
      { kind: "shard", x: 2, y: 2 },
      { kind: "shard", x: 21, y: 11 },
      { kind: "checkpoint", x: 3, y: 11 },
      { kind: "checkpoint", x: 18, y: 2 },
      { kind: "exit", x: 22, y: 6, need: 8 },
    ],
  },
  {
    title: "Sky Ruins",
    objective: "Step on the plates in mural order: 1, 2, 3",
    start: [2, 7],
    rows: ruinRows,
    events: [
      {
        kind: "talk", x: 3, y: 2, speaker: "Mural",
        lines: ["Step on the plates in order: one, two, three.", "The mural has never been wrong. It has never been asked to dance, either."],
      },
      { kind: "plate", x: 5, y: 10, order: 1 },
      { kind: "plate", x: 9, y: 4, order: 2 },
      { kind: "plate", x: 12, y: 8, order: 3 },
      { kind: "checkpoint", x: 3, y: 11 },
      { kind: "checkpoint", x: 21, y: 9 },
      { kind: "shard", x: 20, y: 3 },
      { kind: "shard", x: 20, y: 11 },
      { kind: "exit", x: 22, y: 7, need: 8 },
    ],
  },
  {
    title: "Starbound Gate",
    objective: "Bring all 10 star shards to the gate",
    start: [2, 7],
    final: true,
    rows: gardenRows,
    events: [
      {
        kind: "talk", x: 9, y: 5, speaker: "Starbound Gate",
        lines: [
          "We made it to the Starbound Gate, {name}!",
          "Hatsuki says: 'Ready? Teammates first, compass second.'",
        ],
      },
      {
        kind: "talk", x: 14, y: 9, speaker: "Stargazer",
        lines: ["The gate hums for ten shards. Not nine. Not 'about ten'."],
      },
      { kind: "checkpoint", x: 5, y: 7 },
      { kind: "exit", x: 21, y: 7, need: 10 },
    ],
  },
];
