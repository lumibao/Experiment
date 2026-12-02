import { H, W, label, rand, type GameLogic } from "../engine";
import { fx, nightSky, sprite } from "../fx";
import { sound } from "../../sound";

const ROUND_S = 45;
const HOLES_X = [36, 90, 144];
const HOLES_Y = [104, 160, 216];

type Kind = "mole" | "gold" | "rock";
type State = "idle" | "rising" | "up" | "falling" | "whacked";

interface Hole {
  cx: number;
  cy: number;
  state: State;
  kind: Kind;
  t: number; // time spent in the current state
  hold: number; // how long it stays up
}

const MOLE = [
  "...BBBBBB...",
  "..BBBBBBBB..",
  ".BBBBBBBBBB.",
  "BBKKBBBBKKBB",
  "BBKKBBBBKKBB",
  "BBBBBNNBBBBB",
  "BBBBBTTBBBBB",
  ".BBBBBBBBBB.",
  "..BBBBBBBB..",
];
const MOLE_PAL = { B: "#8B6B5A", K: "#24153B", N: "#E8B4CB", T: "#FBF7FE" };
const GOLD_PAL = { B: "#F3C969", K: "#24153B", N: "#E8B4CB", T: "#FBF7FE" };
const ROCK = [
  "...LLLLL...",
  ".LLLLLLLLL.",
  "LLLLLLLLLLL",
  "LLHLLLLLLLL",
  "LLLLLLLLLLL",
  "DDDDDDDDDDD",
];
const ROCK_PAL = { L: "#7A6A99", H: "#A992D2", D: "#3B2D55" };

/** Garden Whack: moles pop up for a moment. Whack them before they hide. Rocks cost points. */
export function createGardenWhack(): GameLogic {
  fx.reset();
  const flags = new Set<string>();
  const holes: Hole[] = [];
  for (const cy of HOLES_Y) for (const cx of HOLES_X) holes.push({ cx, cy, state: "idle", kind: "mole", t: 0, hold: 1 });
  let spawnIn = 0.7;
  let remaining = ROUND_S;
  let score = 0;
  let over = false;
  let lastTick = ROUND_S;
  let time = 0;

  return {
    get over() {
      return over;
    },
    get score() {
      return score;
    },
    flags,
    update(dt) {
      if (over) return;
      time += dt;
      remaining -= dt;
      if (Math.ceil(remaining) < lastTick && Math.ceil(remaining) <= 5 && Math.ceil(remaining) > 0) {
        lastTick = Math.ceil(remaining);
        sound.tick();
      }
      if (remaining <= 0) {
        over = true;
        sound.win();
        return;
      }

      const elapsed = ROUND_S - remaining;
      spawnIn -= dt;
      if (spawnIn <= 0) {
        const idle = holes.filter((h) => h.state === "idle");
        if (idle.length > 0) {
          const h = idle[Math.floor(Math.random() * idle.length)];
          const roll = Math.random();
          h.kind = roll < 0.16 ? "rock" : roll < 0.26 ? "gold" : "mole";
          h.state = "rising";
          h.t = 0;
          h.hold = Math.max(0.5, 1.15 - elapsed * 0.012) * rand(0.8, 1.15);
        }
        spawnIn = Math.max(0.3, 0.85 - elapsed * 0.009) * rand(0.7, 1.2);
      }

      for (const h of holes) {
        h.t += dt;
        if (h.state === "rising" && h.t >= 0.12) {
          h.state = "up";
          h.t = 0;
        } else if (h.state === "up" && h.t >= h.hold) {
          h.state = "falling";
          h.t = 0;
        } else if (h.state === "falling" && h.t >= 0.12) {
          h.state = "idle";
          h.t = 0;
        } else if (h.state === "whacked" && h.t >= 0.3) {
          h.state = "falling";
          h.t = 0;
        }
      }
    },
    draw(g) {
      nightSky(g, { top: "#120C24", bottom: "#2A1B4A", moon: true });
      // Grass patch and the hole mounds.
      g.fillStyle = "#2A1D45";
      g.fillRect(0, 150, W, H - 150);
      g.fillStyle = "#3B2D55";
      for (let x = 4; x < W; x += 14) g.fillRect(x, 150 + ((x * 7) % 9), 2, 1);
      for (const h of holes) {
        // Dark hole behind the mole.
        g.fillStyle = "#120C24";
        g.fillRect(h.cx - 14, h.cy - 2, 28, 6);
        // Mole or rock peeks out based on its progress.
        const p = h.state === "rising" ? Math.min(1, h.t / 0.12) : h.state === "up" || h.state === "whacked" ? 1 : h.state === "falling" ? 1 - Math.min(1, h.t / 0.12) : 0;
        if (p > 0) {
          const top = h.cy - 14 + (1 - p) * 12;
          if (h.kind === "rock") {
            sprite(g, ROCK, ROCK_PAL, h.cx - 6, Math.round(top), 1, { sx: 1, sy: 1 });
          } else {
            const squash = h.state === "whacked" ? 0.5 : 1;
            const pal = h.kind === "gold" ? GOLD_PAL : MOLE_PAL;
            if (h.kind === "gold") {
              g.globalAlpha = 0.3 + 0.2 * Math.sin(time * 8);
              g.fillStyle = "#F3C969";
              g.fillRect(h.cx - 9, Math.round(top) - 3, 22, 14);
              g.globalAlpha = 1;
            }
            sprite(g, MOLE, pal, h.cx - 6, Math.round(top), 1, { sy: squash });
          }
        }
        // Mound front hides the lower part of whatever is in the hole.
        g.fillStyle = "#4A3B66";
        g.fillRect(h.cx - 15, h.cy + 2, 30, 2);
        g.fillStyle = "#3B2D55";
        g.fillRect(h.cx - 15, h.cy + 4, 30, 2);
      }

      // Timer bar and score.
      const frac = Math.max(0, remaining / ROUND_S);
      g.fillStyle = "rgba(8,6,15,0.6)";
      g.fillRect(0, 0, W, 16);
      g.fillStyle = remaining < 8 ? "#E8B4CB" : "#A992D2";
      g.fillRect(0, 14, Math.round(W * frac), 2);
      label(g, `${score}`, 8, 4);
      label(g, `${Math.max(0, Math.ceil(remaining))}s`, W - 8, 4, remaining < 8 ? "#E8B4CB" : "#D3C2EE", "right");
    },
    pointer(type, x, y) {
      if (type !== "down" || over) return;
      for (const h of holes) {
        if (h.state !== "rising" && h.state !== "up") continue;
        if (Math.abs(x - h.cx) > 20 || Math.abs(y - (h.cy - 6)) > 22) continue;
        if (h.kind === "rock") {
          score = Math.max(0, score - 2);
          fx.shake(2);
          fx.popup(h.cx, h.cy - 22, "-2", "#B9A9D6");
          fx.burst(h.cx, h.cy - 6, "#A992D2", 8, { speed: 70, gravity: 160 });
          sound.hit();
        } else {
          const gold = h.kind === "gold";
          score += gold ? 5 : 1;
          if (gold) flags.add("golden");
          fx.popup(h.cx, h.cy - 22, gold ? "+5" : "+1", gold ? "#FFF6D6" : "#F3E6C8");
          fx.burst(h.cx, h.cy - 8, gold ? "#F3C969" : "#8B6B5A", gold ? 16 : 10, { speed: 100, star: gold, size: gold ? 1 : 2, gravity: 180 });
          sound.whack();
          if (gold) sound.coin();
        }
        h.state = "whacked";
        h.t = 0;
        return;
      }
    },
    key() {
      /* Tap-only game. */
    },
  };
}
