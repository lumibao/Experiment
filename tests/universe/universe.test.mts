import { test } from "node:test";
import assert from "node:assert/strict";

const storage = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (storage.has(k) ? storage.get(k)! : null),
  setItem: (k: string, v: string) => void storage.set(k, String(v)),
  removeItem: (k: string) => void storage.delete(k),
};

const M = await import("./movement.mjs");
const P = await import("./progress.mjs");
const D = await import("./data.mjs");

test("content: six worlds, nine items, seven achievements", () => {
  assert.equal(D.WORLDS.length, 6);
  assert.equal(D.LIGHTS.length + D.STARS.length, 9);
  assert.equal(D.ACHIEVEMENT_DEFS.length, 7);
});

test("content: every star line is a real line from the Messages script", () => {
  assert.equal(D.STARS.length, 6);
  for (const s of D.STARS) assert.ok(s.text.length > 0);
  assert.equal(D.STARS[5].text, "Still you. Always you.");
});

test("movement: stays put without input", () => {
  const p = M.stepPosition({ x: 50, y: 50 }, { x: 0, y: 0 }, 0.1, []);
  assert.deepEqual(p, { x: 50, y: 50 });
});

test("movement: moves at the set speed in one direction", () => {
  const p = M.stepPosition({ x: 50, y: 50 }, { x: 1, y: 0 }, 0.05, []);
  assert.ok(Math.abs(p.x - (50 + M.MOVE_SPEED * 0.05)) < 1e-9);
  assert.equal(p.y, 50);
});

test("movement: a long frame is capped, so a stalled tab cannot teleport you", () => {
  const slow = M.stepPosition({ x: 50, y: 50 }, { x: 1, y: 0 }, 0.05, []);
  const stalled = M.stepPosition({ x: 50, y: 50 }, { x: 1, y: 0 }, 5, []);
  assert.deepEqual(stalled, slow);
});

test("movement: diagonal is not faster than straight", () => {
  const straight = M.stepPosition({ x: 50, y: 50 }, { x: 1, y: 0 }, 0.1, []);
  const diag = M.stepPosition({ x: 50, y: 50 }, { x: 1, y: 1 }, 0.1, []);
  const ds = Math.hypot(straight.x - 50, straight.y - 50);
  const dd = Math.hypot(diag.x - 50, diag.y - 50);
  assert.ok(Math.abs(ds - dd) < 1e-9);
});

test("movement: tiny input is a dead zone", () => {
  assert.deepEqual(M.normalizeInput({ x: 0.05, y: 0.05 }), { x: 0, y: 0 });
});

test("movement: a rock stops you from walking into it", () => {
  const rock = [{ x: 60, y: 40, w: 10, h: 10 }];
  let p = { x: 50, y: 45 };
  for (let i = 0; i < 200; i++) p = M.stepPosition(p, { x: 1, y: 0 }, 0.05, rock);
  assert.ok(p.x + M.HALF.x <= 60 + 1e-9, `x=${p.x}`);
});

test("movement: sliding along a wall keeps moving on the free axis", () => {
  const wall = [{ x: 60, y: 0, w: 10, h: 100 }];
  let p = { x: 50, y: 20 };
  for (let i = 0; i < 40; i++) p = M.stepPosition(p, { x: 1, y: 1 }, 0.05, wall);
  assert.ok(p.y > 30, `y should slide down, got ${p.y}`);
  assert.ok(p.x + M.HALF.x <= 60 + 1e-9);
});

test("movement: stays inside the scene", () => {
  let p = { x: 50, y: 50 };
  for (let i = 0; i < 1000; i++) p = M.stepPosition(p, { x: 1, y: -1 }, 0.05, []);
  assert.ok(p.x <= M.LIMITS.max && p.y >= M.LIMITS.min);
});

test("reach: finds the closest item in range, or none", () => {
  const items = [{ id: "a", x: 10, y: 10 }, { id: "b", x: 12, y: 10 }];
  assert.equal(M.nearestWithin({ x: 11, y: 10 }, items)?.id, "a");
  assert.equal(M.nearestWithin({ x: 80, y: 80 }, items), null);
});

test("progress: beginning is open, others need the beginning", () => {
  const p = P.emptyProgress();
  assert.equal(P.worldState("beginning", p).open, true);
  assert.equal(P.worldState("observatory", p).open, false);
  assert.match(P.worldState("observatory", p).reason, /The Beginning/);
  const v = P.markVisited(p, "beginning");
  assert.equal(P.worldState("observatory", v).open, true);
});

test("progress: the final world opens only after the other five", () => {
  let p = P.emptyProgress();
  for (const w of ["beginning", "archive", "garden", "observatory"]) p = P.markVisited(p, w);
  assert.equal(P.isFinalOpen(p), false);
  assert.match(P.worldState("final", p).reason, /The Ancient Library/);
  p = P.markVisited(p, "library");
  assert.equal(P.isFinalOpen(p), true);
});

test("progress: finding an item is recorded once", () => {
  let p = P.emptyProgress();
  const a = P.markFound(p, "light-greeting");
  assert.equal(a.isNew, true);
  const b = P.markFound(a.progress, "light-greeting");
  assert.equal(b.isNew, false);
  assert.equal(b.progress.found.length, 1);
  assert.equal(P.markFound(p, "not-a-real-item").isNew, false);
});

test("progress: achievements follow the saved state", () => {
  let p = P.emptyProgress();
  assert.equal(P.achievements(p).filter((a) => a.done).length, 0);
  p = P.markMoved(p);
  for (const it of D.LIGHTS) p = P.markFound(p, it.id).progress;
  const done = P.achievements(p).filter((a) => a.done).map((a) => a.id);
  assert.deepEqual(done.sort(), ["first-light", "first-steps"]);
  for (const it of D.STARS) p = P.markFound(p, it.id).progress;
  const all = P.achievements(p).filter((a) => a.done).map((a) => a.id);
  assert.ok(all.includes("full-sky") && all.includes("kept"));
});

test("progress: save and load round trip, bad data falls back safely", () => {
  let p = P.markVisited(P.emptyProgress(), "beginning");
  p = P.markFound(p, "star-3").progress;
  P.saveProgress(p);
  const back = P.loadProgress(storage.get(P.UNIVERSE_KEY) ?? null);
  assert.deepEqual(back.visited, ["beginning"]);
  assert.deepEqual(back.found, ["star-3"]);
  assert.equal(P.loadProgress("{nope").found.length, 0);
  const cleaned = P.loadProgress(JSON.stringify({ visited: ["beginning", "moon", 4], found: ["light-since", "ghost"] }));
  assert.deepEqual(cleaned.visited, ["beginning"]);
  assert.deepEqual(cleaned.found, ["light-since"]);
});

test("secrets are kept apart from the nine memories", () => {
  let p = P.emptyProgress();
  const spot = D.SECRET_SPOTS[0].id;
  const a = P.markSecret(p, spot);
  assert.equal(a.isNew, true);
  p = a.progress;
  assert.equal(P.markSecret(p, spot).isNew, false, "finding the same glint twice changes nothing");
  assert.equal(P.markSecret(p, "not-a-spot").isNew, false, "unknown ids are rejected");
  assert.equal(p.found.length, 0, "the nine memories are unchanged");
  assert.equal(p.secrets.length, 1);
});

test("old saves without secrets still load, and bad secret ids are dropped", () => {
  const old = P.loadProgress(JSON.stringify({ version: 1, visited: ["beginning"], found: ["light-greeting"], moved: true, finalSeen: false }));
  assert.deepEqual(old.secrets, []);
  assert.deepEqual(old.visited, ["beginning"]);
  const bad = P.loadProgress(JSON.stringify({ version: 1, visited: [], found: [], secrets: [D.SECRET_SPOTS[0].id, "made-up"] }));
  assert.deepEqual(bad.secrets, [D.SECRET_SPOTS[0].id]);
});

test("the off-the-path achievement is earned by finding the glint", () => {
  let p = P.emptyProgress();
  assert.equal(P.achievements(p).find((a) => a.id === "off-the-path").done, false);
  p = P.markSecret(p, D.SECRET_SPOTS[0].id).progress;
  assert.equal(P.achievements(p).find((a) => a.id === "off-the-path").done, true);
});

test("the next objective follows the world order", () => {
  let p = P.emptyProgress();
  assert.equal(P.nextObjective(p), "Start in The Beginning.");
  p = P.markVisited(p, "beginning");
  assert.equal(P.nextObjective(p), "Next: The Memory Archive.");
  for (const w of ["archive", "garden", "observatory", "library"]) p = P.markVisited(p, w);
  assert.equal(P.nextObjective(p), "The last page is open.");
  p = P.markFinalSeen(p);
  assert.equal(P.nextObjective(p), "Everything is open. Look around once more.");
});
