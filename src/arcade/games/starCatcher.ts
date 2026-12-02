import { H, W, backdrop, clamp, label, rand, type GameLogic } from "../engine";

type Kind = "star" | "gold" | "cloud";
interface Falling {
  x: number;
  y: number;
  kind: Kind;
}

const BASKET_Y = H - 26;
const BASKET_HALF = 20;

/** Catch falling stars in a basket. Dark clouds cost a life. */
export function createStarCatcher(): GameLogic {
  let basketX = W / 2;
  let targetX = W / 2;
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
      if (left !== right) targetX = clamp(targetX + (right ? 1 : -1) * 160 * dt, 0, W);
      basketX = clamp(basketX + (targetX - basketX) * Math.min(1, dt * 14), BASKET_HALF, W - BASKET_HALF);

      spawnIn -= dt;
      if (spawnIn <= 0) {
        const roll = Math.random();
        const kind: Kind = roll < 0.12 ? "cloud" : roll < 0.22 ? "gold" : "star";
        items.push({ x: rand(10, W - 10), y: -8, kind });
        spawnIn = Math.max(0.38, 0.95 - score * 0.012 - elapsed * 0.004) * rand(0.7, 1.2);
      }

      const v = speed();
      items = items.filter((it) => {
        it.y += v * dt;
        const inBasket = it.y >= BASKET_Y - 4 && it.y <= BASKET_Y + 8 && Math.abs(it.x - basketX) < BASKET_HALF + 2;
        if (inBasket) {
          if (it.kind === "cloud") {
            lives -= 1;
            flashT = 0.35;
            if (lives <= 0) over = true;
          } else {
            score += it.kind === "gold" ? 5 : 1;
            if (it.kind === "gold") flags.add("gold");
            catchT = 0.15;
          }
          return false;
        }
        return it.y < H + 10;
      });
    },
    draw(g) {
      backdrop(g);
      const t = performance.now() / 1000;
      g.fillStyle = "#F3E6C8";
      for (const s of twinkle) {
        g.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + s.p));
        g.fillRect(s.x, s.y, 1, 1);
      }
      g.globalAlpha = 1;

      for (const it of items) {
        if (it.kind === "cloud") {
          g.fillStyle = "#4A3B66";
          g.fillRect(it.x - 6, it.y - 2, 12, 5);
          g.fillRect(it.x - 3, it.y - 5, 6, 3);
          g.fillStyle = "#6E55A0";
          g.fillRect(it.x - 5, it.y - 2, 10, 1);
        } else {
          const c = it.kind === "gold" ? "#F3E6C8" : "#FFE9A8";
          g.fillStyle = c;
          const r = it.kind === "gold" ? 3 : 2;
          g.fillRect(it.x - 1, it.y - r - 1, 2, 2 * r + 2);
          g.fillRect(it.x - r - 1, it.y - 1, 2 * r + 2, 2);
          if (it.kind === "gold") {
            g.fillStyle = "rgba(243,230,200,0.35)";
            g.fillRect(it.x - 5, it.y - 5, 10, 10);
          }
        }
      }

      // Basket with a rim and a catch glow.
      const bx = Math.round(basketX);
      g.fillStyle = catchT > 0 ? "#F3E6C8" : "#D3C2EE";
      g.fillRect(bx - BASKET_HALF, BASKET_Y, BASKET_HALF * 2, 4);
      g.fillStyle = "#A992D2";
      g.fillRect(bx - BASKET_HALF + 2, BASKET_Y + 4, BASKET_HALF * 2 - 4, 4);
      g.fillRect(bx - BASKET_HALF + 6, BASKET_Y + 8, BASKET_HALF * 2 - 12, 2);

      // Lives as pixel hearts-ish blocks.
      for (let i = 0; i < 3; i++) {
        g.fillStyle = i < lives ? "#E8B4CB" : "rgba(232,180,203,0.2)";
        g.fillRect(W - 14 - i * 9, 6, 6, 6);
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
