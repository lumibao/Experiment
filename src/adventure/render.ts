import { chapterOf, companionTile, eventAt, openKey, type Game } from "./engine";
import { fx } from "../arcade/fx";
import { prefersReducedMotion } from "../motion";
import { MAP_H, MAP_W, TOTAL_SHARDS, VIEW_TILES_H, VIEW_TILES_W, CHAPTERS } from "./world";

/** Logical canvas size: 20 x 11 tiles of 16 px each. */
export const TILE = 16;
export const VIEW_W = VIEW_TILES_W * TILE;
export const VIEW_H = VIEW_TILES_H * TILE;

const C = {
  grass: "#2F6B4F",
  grassDark: "#27593F",
  grassLight: "#3E8A63",
  path: "#6E5A8E",
  pathStone: "#8C78AE",
  wall: "#3B3050",
  wallTop: "#5D4B7A",
  water: "#1B3A6B",
  waterWave: "#4F7FB8",
  tree: "#2E7D5B",
  trunk: "#5A3D4A",
  gold: "#F3E6C8",
  rose: "#E8B4CB",
  lavender: "#D3C2EE",
  violet: "#5D418A",
  ink: "#24153B",
  skin: "#F6D5B8",
};

const hash = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

function palette(name: "heroine" | "hatsuki") {
  return name === "heroine"
    ? { hair: "#2B1830", shirt: "#6E55A0", pants: "#24153B", scarf: C.gold }
    : { hair: "#7FD1C7", shirt: C.rose, pants: "#3B3050", scarf: C.lavender };
}

/** Small pixel person, 12 x 16, drawn at (x, y) top-left. */
function drawPerson(g: CanvasRenderingContext2D, x: number, y: number, who: "heroine" | "hatsuki", moving: boolean, frame: number) {
  const p = palette(who);
  const legOff = moving ? (frame % 2 === 0 ? 1 : -1) : 0;
  g.fillStyle = C.ink;
  g.fillRect(x + 3, y + 14, 3, 2 + legOff);
  g.fillRect(x + 6, y + 14, 3, 2 - legOff);
  g.fillStyle = p.pants;
  g.fillRect(x + 3, y + 12, 3, 3);
  g.fillRect(x + 6, y + 12, 3, 3);
  g.fillStyle = p.shirt;
  g.fillRect(x + 2, y + 7, 8, 6);
  g.fillStyle = p.scarf;
  g.fillRect(x + 3, y + 7, 6, 1);
  g.fillStyle = C.skin;
  g.fillRect(x + 3, y + 3, 6, 5);
  g.fillStyle = p.hair;
  g.fillRect(x + 2, y + 1, 8, 3);
  g.fillRect(x + 2, y + 3, 1, 4);
  g.fillRect(x + 9, y + 3, 1, 4);
  g.fillStyle = C.ink;
  g.fillRect(x + 4, y + 5, 1, 2);
  g.fillRect(x + 7, y + 5, 1, 2);
}

function drawTile(g: CanvasRenderingContext2D, ch: string, x: number, y: number, t: number, opened: boolean, crystal: boolean, plateLit: boolean) {
  const px = x * TILE;
  const py = y * TILE;
  if (ch === "~") {
    g.fillStyle = C.water;
    g.fillRect(px, py, TILE, TILE);
    g.fillStyle = C.waterWave;
    const off = Math.round(Math.sin(t * 2 + x) * 2);
    g.fillRect(px + 2 + off, py + 5, 6, 1);
    g.fillRect(px + 8 - off, py + 11, 5, 1);
    return;
  }
  if (ch === "#") {
    if (crystal) {
      g.fillStyle = C.grass;
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = C.violet;
      g.fillRect(px + 3, py + 2, 10, 13);
      g.fillStyle = C.wallTop;
      g.fillRect(px + 5, py + 1, 6, 3);
      const sparkle = Math.sin(t * 3 + x * 2 + y) > 0.6;
      g.fillStyle = sparkle ? C.gold : C.lavender;
      g.fillRect(px + 6 + (x % 3), py + 5, 2, 2);
      return;
    }
    g.fillStyle = C.wall;
    g.fillRect(px, py, TILE, TILE);
    g.fillStyle = C.wallTop;
    g.fillRect(px, py, TILE, 2);
    return;
  }
  if (ch === "T") {
    drawGrass(g, px, py, x, y);
    g.fillStyle = C.trunk;
    g.fillRect(px + 7, py + 9, 2, 7);
    g.fillStyle = C.tree;
    g.fillRect(px + 2, py + 1, 12, 9);
    g.fillRect(px + 4, py, 8, 1);
    g.fillStyle = C.grassLight;
    g.fillRect(px + 4, py + 3, 3, 2);
    return;
  }
  if (ch === "," || ch === "B") {
    if (ch === "B" && !opened) {
      // Broken bridge: a few planks over the water.
      g.fillStyle = C.water;
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = C.trunk;
      g.fillRect(px, py + 6, 5, 3);
      g.fillRect(px + 11, py + 9, 5, 3);
      return;
    }
    g.fillStyle = ch === "B" ? "#8E7A5A" : C.path;
    g.fillRect(px, py, TILE, TILE);
    g.fillStyle = ch === "B" ? "#6E5A3C" : C.pathStone;
    g.fillRect(px + 2, py + 4, 4, 2);
    g.fillRect(px + 9, py + 10, 4, 2);
    return;
  }
  if (ch === "G") {
    if (opened) {
      drawGrass(g, px, py, x, y);
      return;
    }
    g.fillStyle = C.wall;
    g.fillRect(px, py, TILE, TILE);
    g.fillStyle = C.gold;
    g.fillRect(px + 6, py + 5, 4, 5);
    g.fillStyle = C.ink;
    g.fillRect(px + 7, py + 7, 2, 2);
    return;
  }
  if (ch === "X") {
    drawGrass(g, px, py, x, y);
    const pulse = 0.5 + 0.5 * Math.sin(t * 3);
    g.fillStyle = `rgba(232,180,203,${0.45 + pulse * 0.4})`;
    g.fillRect(px + 3, py + 1, 10, 14);
    g.fillStyle = C.lavender;
    g.fillRect(px + 6, py + 4, 4, 8);
    return;
  }
  if (ch === "C") {
    drawGrass(g, px, py, x, y);
    g.fillStyle = C.wall;
    g.fillRect(px + 7, py + 8, 2, 8);
    const glow = 0.5 + 0.5 * Math.sin(t * 4 + x);
    g.fillStyle = `rgba(243,230,200,${0.5 + glow * 0.4})`;
    g.fillRect(px + 5, py + 4, 6, 5);
    return;
  }
  if (ch === "F") {
    drawGrass(g, px, py, x, y);
    g.fillStyle = (x + y) % 2 ? C.rose : C.gold;
    g.fillRect(px + 4 + (x % 5), py + 5 + (y % 4), 2, 2);
    return;
  }
  // Grass, and the base for anything walkable or talkable.
  drawGrass(g, px, py, x, y);
  if (plateLit) {
    g.fillStyle = C.lavender;
    g.fillRect(px + 2, py + 2, 12, 12);
  }
}

function drawGrass(g: CanvasRenderingContext2D, px: number, py: number, x: number, y: number) {
  g.fillStyle = C.grass;
  g.fillRect(px, py, TILE, TILE);
  const h = hash(x, y);
  if (h > 0.55) {
    g.fillStyle = C.grassLight;
    g.fillRect(px + Math.floor(h * 11), py + Math.floor(h * 7) + 3, 2, 2);
  } else if (h < 0.2) {
    g.fillStyle = C.grassDark;
    g.fillRect(px + 3, py + 10, 4, 2);
  }
}

function drawEvent(g: CanvasRenderingContext2D, speaker: string | undefined, kind: string, px: number, py: number, t: number) {
  if (kind === "shard") {
    const bob = Math.round(Math.sin(t * 3) * 1);
    const y = py + 4 + bob;
    g.fillStyle = C.gold;
    g.fillRect(px + 7, y, 2, 2);
    g.fillRect(px + 5, y + 2, 6, 2);
    g.fillRect(px + 7, y + 4, 2, 2);
    g.fillStyle = `rgba(243,230,200,${0.25 + 0.2 * Math.sin(t * 4)})`;
    g.fillRect(px + 3, y - 2, 10, 10);
    return;
  }
  if (kind === "key") {
    g.fillStyle = C.gold;
    g.fillRect(px + 4, py + 6, 5, 5);
    g.fillRect(px + 8, py + 8, 5, 2);
    g.fillRect(px + 11, py + 10, 2, 2);
    g.fillStyle = C.ink;
    g.fillRect(px + 5, py + 7, 2, 2);
    return;
  }
  if (speaker === "Lantern") {
    g.fillStyle = C.wall;
    g.fillRect(px + 7, py + 8, 2, 8);
    g.fillStyle = C.gold;
    g.fillRect(px + 5, py + 3, 6, 6);
    return;
  }
  if (speaker === "Stargazer") {
    g.fillStyle = C.violet;
    g.fillRect(px + 3, py + 4, 10, 12);
    g.fillStyle = C.skin;
    g.fillRect(px + 5, py + 2, 6, 4);
    g.fillStyle = C.gold;
    g.fillRect(px + 7, py, 2, 2);
    return;
  }
  if (speaker === "Sign" || speaker === "Mural" || speaker === "Starbound Gate") {
    g.fillStyle = C.trunk;
    g.fillRect(px + 7, py + 8, 2, 8);
    g.fillStyle = speaker === "Mural" ? C.lavender : "#8E7A5A";
    g.fillRect(px + 2, py + 2, 12, 7);
    g.fillStyle = C.ink;
    g.fillRect(px + 4, py + 4, 8, 1);
    g.fillRect(px + 4, py + 6, 6, 1);
  }
}

/** Draw one frame of the expedition into a VIEW_W x VIEW_H canvas. */
let nextFirefly = 0;

export function drawAdventure(g: CanvasRenderingContext2D, game: Game) {
  const ch = chapterOf(game);
  const ci = game.chapter;
  const t = game.time;
  const crystal = ci === 3;

  // Camera follows the heroine, eased by the step animation.
  const k = game.moveT;
  const hx = (game.fromX + (game.x - game.fromX) * k) * TILE;
  const hy = (game.fromY + (game.y - game.fromY) * k) * TILE;
  const maxX = MAP_W * TILE - VIEW_W;
  const maxY = MAP_H * TILE - VIEW_H;
  const camX = Math.round(Math.max(0, Math.min(maxX, hx + TILE / 2 - VIEW_W / 2)));
  const camY = Math.round(Math.max(0, Math.min(maxY, hy + TILE / 2 - VIEW_H / 2)));

  // Fireflies drift through the view. They are particles, so they stay in world space.
  if (game.time > nextFirefly && !prefersReducedMotion()) {
    nextFirefly = game.time + 0.45;
    fx.burst(camX + Math.random() * VIEW_W, camY + Math.random() * VIEW_H, ch.dark ? "#E8B4CB" : "#F3E6C8", 1, { speed: 10, life: 2.6, size: 1, gravity: -4 });
  }

  g.save();
  g.translate(-camX, -camY);
  const x0 = Math.max(0, Math.floor(camX / TILE) - 1);
  const x1 = Math.min(MAP_W - 1, Math.ceil((camX + VIEW_W) / TILE) + 1);
  const y0 = Math.max(0, Math.floor(camY / TILE) - 1);
  const y1 = Math.min(MAP_H - 1, Math.ceil((camY + VIEW_H) / TILE) + 1);

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const c = ch.rows[y][x];
      const opened = (c === "G" || c === "B") && game.flags.has(openKey(game, x, y));
      const ev = eventAt(ch, x, y);
      const plateLit = ev?.kind === "plate" && (ev.order ?? 0) <= game.plateSeq;
      drawTile(g, c, x, y, t, opened, crystal && c === "#", plateLit);
    }
  }

  // Events on top of tiles.
  for (const ev of ch.events) {
    if (ev.x < x0 || ev.x > x1 || ev.y < y0 || ev.y > y1) continue;
    const px = ev.x * TILE;
    const py = ev.y * TILE;
    const id = `${ci}:${ev.x},${ev.y}`;
    if ((ev.kind === "shard" || ev.kind === "key") && game.collected.has(id)) continue;
    if (ev.kind === "shard" || ev.kind === "key") {
      drawEvent(g, undefined, ev.kind, px, py, t);
    } else if (ev.kind === "talk") {
      drawEvent(g, ev.speaker, "talk", px, py, t);
    } else if (ev.kind === "plate") {
      const lit = (ev.order ?? 0) <= game.plateSeq;
      g.fillStyle = lit ? C.lavender : C.violet;
      g.fillRect(px + 2, py + 3, 12, 10);
      g.fillStyle = C.ink;
      g.font = "9px monospace";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(String(ev.order), px + 8, py + 8);
    }
  }

  // Companion (two steps behind) and heroine.
  if (game.flags.has("joined")) {
    const [cx, cy] = companionTile(game);
    // Hatsuki breathes while standing still.
    const idle = Math.sin(t * 3 + 1) > 0.6 ? -1 : 0;
    drawPerson(g, cx * TILE + 2, cy * TILE - 2 + idle, "hatsuki", false, 0);
  }
  const moving = game.moveT < 1;
  const frame = Math.floor(t * 9);
  // Walking bounces every other step; standing still breathes.
  const bob = moving ? (frame % 2 === 0 ? -1 : 0) : Math.sin(t * 3) > 0.6 ? -1 : 0;
  drawPerson(g, Math.round(hx) + 2, Math.round(hy) - 2 + bob, "heroine", moving, frame);
  fx.render(g);
  g.restore();

  // Lantern darkness in the caves: a radial hole around the heroine.
  if (ch.dark) {
    const cx = hx + TILE / 2 - camX;
    const cy = hy + TILE / 2 - camY;
    const grad = g.createRadialGradient(cx, cy, 30, cx, cy, 88);
    grad.addColorStop(0, "rgba(5,3,12,0)");
    grad.addColorStop(0.6, "rgba(5,3,12,0.6)");
    grad.addColorStop(1, "rgba(5,3,12,0.96)");
    g.fillStyle = grad;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  drawHud(g, game, ci);

  if (game.card > 0) {
    // Fade in over the first 0.4 s, fade out over the last 0.5 s.
    const a = Math.max(0, Math.min(1, game.card / 0.5, (2.6 - game.card) / 0.4));
    g.fillStyle = `rgba(8,6,15,${0.85 * a})`;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
    g.globalAlpha = a;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = C.rose;
    g.font = "9px monospace";
    g.fillText(`CHAPTER ${ci + 1} of ${CHAPTERS.length}`, VIEW_W / 2, VIEW_H / 2 - 14);
    g.fillStyle = C.gold;
    g.font = "bold 14px monospace";
    g.fillText(ch.title.toUpperCase(), VIEW_W / 2, VIEW_H / 2 + 4);
    g.globalAlpha = 1;
  }
}

function drawHud(g: CanvasRenderingContext2D, game: Game, ci: number) {
  const ch = CHAPTERS[ci];
  g.textBaseline = "top";
  g.textAlign = "left";
  g.font = "8px monospace";
  // Top bar.
  g.fillStyle = "rgba(8,6,15,0.7)";
  g.fillRect(0, 0, VIEW_W, 14);
  g.fillStyle = C.gold;
  g.fillText(`★ ${game.shards}/${TOTAL_SHARDS}`, 6, 4);
  g.textAlign = "right";
  g.fillStyle = C.lavender;
  g.fillText(`lantern ${game.keys}/2`, VIEW_W - 6, 4);
  // Bottom objective band.
  g.textAlign = "left";
  g.fillStyle = "rgba(8,6,15,0.78)";
  g.fillRect(0, VIEW_H - 14, VIEW_W, 14);
  g.fillStyle = C.lavender;
  g.fillText(ch.objective, 6, VIEW_H - 10);
  if (game.toast) {
    const a = Math.min(1, game.toast.t);
    g.globalAlpha = a;
    g.fillStyle = "rgba(8,6,15,0.85)";
    const w = Math.min(VIEW_W - 16, g.measureText(game.toast.text).width + 12);
    g.fillRect(VIEW_W / 2 - w / 2, 20, w, 13);
    g.fillStyle = C.gold;
    g.textAlign = "center";
    g.fillText(game.toast.text, VIEW_W / 2, 23);
    g.globalAlpha = 1;
  }
}
