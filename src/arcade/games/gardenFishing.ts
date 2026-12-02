import { H, W, clamp, label, rand, type GameLogic } from "../engine";
import { fx } from "../fx";
import { sound } from "../../sound";

const BOB_X = 110;
const BOB_Y = 118;

type Fish = "minnow" | "koi" | "golden";
const FISH_POINTS: Record<Fish, number> = { minnow: 2, koi: 5, golden: 10 };
const FISH_LABEL: Record<Fish, string> = { minnow: "minnow +2", koi: "koi +5", golden: "GOLDEN +10" };
const MAX_MISSES = 3;

type Phase = "wait" | "bite" | "caught";

/** Tap when the bobber starts bouncing ("!") to hook the fish before it escapes. */
export function createGardenFishing(): GameLogic {
  let phase: Phase = "wait";
  let timer = rand(1.2, 2.8);
  let biteWindow = 0.9;
  let score = 0;
  let misses = 0;
  let over = false;
  let lastFish: Fish | null = null;
  let catchTimer = 0;
  let spook = 0;
  let time = 0;
  const flags = new Set<string>();

  const window_ = () => Math.max(0.5, 0.95 - score * 0.012);

  function tap() {
    if (over) return;
    if (phase === "bite") {
      const roll = Math.random();
      const fish: Fish = roll < 0.08 ? "golden" : roll < 0.38 ? "koi" : "minnow";
      score += FISH_POINTS[fish];
      lastFish = fish;
      if (fish === "golden") flags.add("golden");
      phase = "caught";
      catchTimer = 0.9;
      const color = fish === "golden" ? "#FFF6D6" : fish === "koi" ? "#F2A65A" : "#7FD1C7";
      fx.burst(BOB_X, BOB_Y, color, fish === "golden" ? 18 : 10, { speed: 90, star: true, size: 1, gravity: 120 });
      fx.popup(BOB_X, BOB_Y - 26, `+${FISH_POINTS[fish]}`, color);
      if (fish === "golden") sound.coin();
      else sound.catchNote(score);
    } else if (phase === "wait") {
      // Too early: the fish scatter. That counts as a miss, so spamming taps ends the run.
      spook = 0.6;
      misses += 1;
      lastFish = null;
      fx.burst(BOB_X, BOB_Y, "#7FD1C7", 10, { speed: 60, size: 2, gravity: 200 });
      sound.splash();
      if (misses >= MAX_MISSES) {
        over = true;
        sound.lose();
        return;
      }
      timer = rand(1.2, 2.8);
    }
  }

  return {
    get over() {
      return over;
    },
    get score() {
      return score;
    },
    /** Current stage, exposed for tests and the HUD. */
    get phase() {
      return phase;
    },
    flags,
    update(dt) {
      if (over) return;
      time += dt;
      spook = Math.max(0, spook - dt);
      if (phase === "wait") {
        timer -= dt;
        if (timer <= 0) {
          phase = "bite";
          biteWindow = window_();
          timer = biteWindow;
        }
      } else if (phase === "bite") {
        timer -= dt;
        if (timer <= 0) {
          misses += 1;
          lastFish = null;
          fx.burst(BOB_X, BOB_Y, "#7FD1C7", 8, { speed: 50, size: 2, gravity: 200 });
          sound.splash();
          if (misses >= MAX_MISSES) {
            over = true;
            sound.lose();
            return;
          }
          phase = "wait";
          timer = rand(1.2, 2.8);
        }
      } else if (phase === "caught") {
        catchTimer -= dt;
        if (catchTimer <= 0) {
          phase = "wait";
          timer = rand(1.2, 2.8);
        }
      }
    },
    draw(g) {
      // Pond with bands of water.
      const grad = g.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#1B2A4A");
      grad.addColorStop(0.55, "#16406A");
      grad.addColorStop(1, "#0E2236");
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
      g.fillStyle = "rgba(143,211,199,0.12)";
      for (let y = 30; y < H; y += 16) {
        const off = Math.sin(time * 1.3 + y * 0.2) * 3;
        g.fillRect(Math.round(off) + 8, y, 40, 1);
        g.fillRect(Math.round(-off) + 100, y + 6, 50, 1);
      }

      // Lily pads and reeds on the banks.
      g.fillStyle = "#2F6B4F";
      g.fillRect(0, H - 36, W, 36);
      g.fillStyle = "#3E8A63";
      g.fillRect(0, H - 36, W, 4);
      g.fillStyle = "#7FD1C7";
      for (const [x, y] of [[14, 60], [140, 84], [28, 150]]) g.fillRect(x, y, 8, 3);
      g.fillStyle = "#5D418A";
      g.fillRect(8, H - 52, 2, 18);
      g.fillRect(168, H - 48, 2, 14);

      // Rod and line.
      const bobY = 118 + (phase === "bite" ? Math.sin(time * 30) * 3 : Math.sin(time * 2) * 1.5);
      const bx = BOB_X;
      g.strokeStyle = "rgba(211,194,238,0.7)";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(170, 60);
      g.lineTo(bx, bobY);
      g.stroke();
      g.fillStyle = "#A992D2";
      g.fillRect(166, 56, 6, 4);

      // Bobber.
      g.fillStyle = phase === "bite" ? "#E8B4CB" : "#FBF7FE";
      g.fillRect(bx - 3, bobY - 3, 6, 6);
      g.fillStyle = "#E8B4CB";
      g.fillRect(bx - 3, bobY, 6, 3);

      if (phase === "bite") {
        // Exclamation bubble and a window bar that shrinks.
        const frac = clamp(timer / biteWindow, 0, 1);
        g.fillStyle = "#F3E6C8";
        g.fillRect(bx - 4, 72, 8, 14);
        g.fillStyle = "#24153B";
        g.fillRect(bx - 1, 75, 2, 6);
        g.fillRect(bx - 1, 82, 2, 2);
        g.fillStyle = "#E8B4CB";
        g.fillRect(bx - 20, 92, 40 * frac, 3);
        g.fillStyle = "rgba(255,255,255,0.25)";
        g.fillRect(bx - 20 + 40 * frac, 92, 40 * (1 - frac), 3);
        label(g, "TAP!", bx, 100, "#F3E6C8", "center");
      }
      if (phase === "wait" && spook > 0) label(g, "SPOOKED", bx, 100, "#E8B4CB", "center");

      if (phase === "caught" && lastFish) {
        const color = lastFish === "golden" ? "#F3E6C8" : lastFish === "koi" ? "#F2A65A" : "#7FD1C7";
        g.fillStyle = color;
        g.fillRect(bx - 8, 96, 16, 8);
        g.fillRect(bx + 8, 98, 4, 4);
        label(g, FISH_LABEL[lastFish], W / 2, 56, color, "center");
      }

      // HUD.
      label(g, `${score}`, 8, 6);
      for (let i = 0; i < MAX_MISSES; i++) {
        g.fillStyle = i < misses ? "rgba(232,180,203,0.25)" : "#E8B4CB";
        g.fillRect(W - 14 - i * 9, 6, 6, 6);
      }
    },
    pointer(type) {
      if (type === "down") tap();
    },
    key(code, down) {
      if (down && (code === "Space" || code === "Enter")) tap();
    },
  };
}
