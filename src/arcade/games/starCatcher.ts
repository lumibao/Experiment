import { H, W, clamp, label, rand, type GameLogic } from "../engine";
import { fx, grumpyCloud, hills, nightSky, sprite } from "../fx";
import { sound } from "../../sound";

type Kind = "star" | "gold" | "cloud";
interface Falling {
  x: number;
  y: number;
  kind: Kind;
  spin: number;
}

const BASKET_Y = H - 26;
const BASKET_HALF = 20;

const STAR = [
  "...Y...",
  "...Y...",
  ".YYYYY.",
  "YYYYYYY",
  ".YYYYY.",
  ".YY.YY.",
  "YY...YY",
];
const GOLD_STAR = [
  "...G...",
  "...G...",
  ".GGGGG.",
  "GGGGGGG",
  ".GGGGG.",
  ".GG.GG.",
  "GG...GG",
];
const STAR_PAL = { Y: "#FFE9A8" };
const GOLD_PAL = { G: "#FFF6D6" };

/** Catch falling stars in a basket. Grumpy clouds cost a life. */
export function createStarCatcher(): GameLogic {
  fx.reset();
  let basketX = W / 2;
  let targetX = W / 2;
  let squash = 0;
  let held = false;
  let left = false;
  let right = false;
  let items: Falling[] = [];
  let spawnIn = 0.6;
  let elapsed = 0;
  let lives = 3;
  let score = 0;
  let over = false;
  let flashT = 0;
  let catchT = 0;
  let catchStreak = 0;
  const flags = new Set<string>();
  const twinkle = Array.from({ length: 16 }, (_, i) => ({ x: (i * 47) % W, y: (i * 73) % (H - 60), p: i * 0.7 }));

  const speed = () => Math.min(130, 48 + score * 1.2 + elapsed * 1.5);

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
      elapsed += dt;
      flashT = Math.max(0, flashT - dt);
      catchT = Math.max(0, catchT - dt);
      squash = Math.max(0, squash - dt * 4);
      if (left !== right) targetX = clamp(targetX + (right ? 1 : -1) * 160 * dt, 0, W);
      const before = basketX;
      basketX = clamp(basketX + (targetX - basketX) * Math.min(1, dt * 14), BASKET_HALF, W - BASKET_HALF);
      if (Math.abs(basketX - before) > 2) squash = Math.max(squash, 0.25);

      spawnIn -= dt;
      if (spawnIn <= 0) {
        const roll = Math.random();
        const kind: Kind = roll < 0.12 ? "cloud" : roll < 0.22 ? "gold" : "star";
        items.push({ x: rand(10, W - 10), y: -8, kind, spin: Math.random() * 6 });
        spawnIn = Math.max(0.38, 0.95 - score * 0.012 - elapsed * 0.004) * rand(0.7, 1.2);
      }

      const v = speed();
      items = items.filter((it) => {
        it.y += v * dt;
        it.spin += dt * 4;
        const inBasket = it.y >= BASKET_Y - 4 && it.y <= BASKET_Y + 8 && Math.abs(it.x - basketX) < BASKET_HALF + 2;
        if (inBasket) {
          if (it.kind === "cloud") {
            lives -= 1;
            flashT = 0.35;
            catchStreak = 0;
            fx.shake(3);
            fx.burst(it.x, BASKET_Y, "#6E55A0", 12, { speed: 90, gravity: 220 });
            fx.popup(it.x, BASKET_Y - 12, "OUCH", "#FFB7C5");
            sound.hit();
            if (lives <= 0) {
              over = true;
              sound.lose();
            }
          } else {
            const gold = it.kind === "gold";
            score += gold ? 5 : 1;
            catchStreak += 1;
            if (gold) flags.add("gold");
            catchT = 0.15;
            squash = 0.5;
            fx.burst(it.x, BASKET_Y, gold ? "#FFF6D6" : "#FFE9A8", gold ? 16 : 8, { speed: gold ? 110 : 70, star: true, size: 1, gravity: 60 });
            fx.popup(it.x, BASKET_Y - 10, gold ? "+5" : "+1", gold ? "#FFF6D6" : "#F3E6C8");
            if (catchStreak > 0 && catchStreak % 10 === 0) fx.popup(basketX, BASKET_Y - 22, "STREAK!", "#E8B4CB");
            sound.catchNote(catchStreak - 1);
            if (gold) sound.coin();
          }
          return false;
        }
        return it.y < H + 10;
      });
    },
    draw(g) {
      nightSky(g);
      hills(g, elapsed * 6, H - 26, 4, 0.05, "#171126");
      hills(g, elapsed * 10, H - 14, 3, 0.09, "#100B1E");
      const t = performance.now() / 1000;
      g.fillStyle = "#F3E6C8";
      for (const s of twinkle) {
        g.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(t * 1.4 + s.p));
        g.fillRect(s.x, s.y, 1, 1);
      }
      g.globalAlpha = 1;

      for (const it of items) {
        if (it.kind === "cloud") {
          grumpyCloud(g, Math.round(it.x), Math.round(it.y));
        } else {
          const gold = it.kind === "gold";
          const w = Math.max(1, Math.round(Math.abs(Math.cos(it.spin)) * 7));
          if (gold) {
            g.globalAlpha = 0.25;
            g.fillStyle = "#F3E6C8";
            g.fillRect(Math.round(it.x) - 6, Math.round(it.y) - 6, 13, 13);
            g.globalAlpha = 1;
          }
          const rows = gold ? GOLD_STAR : STAR;
          sprite(g, rows, gold ? GOLD_PAL : STAR_PAL, Math.round(it.x) - Math.round(w / 2), Math.round(it.y) - 3, 1, { sx: w / 7 });
        }
      }

      // Basket: squashes on a catch, wobbles while it moves.
      const bx = Math.round(basketX);
      const sq = squash;
      const bw = BASKET_HALF * 2 * (1 + sq * 0.12);
      const bh = 4 * (1 - sq * 0.3);
      const bxx = Math.round(bx - bw / 2);
      g.fillStyle = catchT > 0 ? "#F3E6C8" : "#D3C2EE";
      g.fillRect(bxx, BASKET_Y, Math.round(bw), Math.round(bh));
      g.fillStyle = "#A992D2";
      g.fillRect(bxx + 2, BASKET_Y + Math.round(bh), Math.round(bw) - 4, 4);
      g.fillRect(bxx + 6, BASKET_Y + Math.round(bh) + 4, Math.round(bw) - 12, 2);
      g.fillStyle = "rgba(243,230,200,0.5)";
      g.fillRect(bxx + 3, BASKET_Y + 1, 4, 1);

      // Lives as little hearts.
      for (let i = 0; i < 3; i++) {
        g.fillStyle = i < lives ? "#E8B4CB" : "rgba(232,180,203,0.2)";
        const x = W - 14 - i * 10;
        g.fillRect(x + 1, 6, 2, 1);
        g.fillRect(x + 4, 6, 2, 1);
        g.fillRect(x, 7, 7, 2);
        g.fillRect(x + 1, 9, 5, 1);
        g.fillRect(x + 2, 10, 3, 1);
        g.fillRect(x + 3, 11, 1, 1);
      }
      if (flashT > 0) {
        g.fillStyle = `rgba(232,80,120,${flashT * 0.5})`;
        g.fillRect(0, 0, W, H);
      }
      label(g, `${score}`, 8, 6);
    },
    pointer(type, x) {
      if (type === "down") {
        held = true;
        targetX = x;
      } else if (type === "move" && held) {
        targetX = x;
      } else if (type === "up") {
        held = false;
      }
    },
    key(code, down) {
      if (code === "ArrowLeft" || code === "KeyA") left = down;
      if (code === "ArrowRight" || code === "KeyD") right = down;
    },
  };
}
