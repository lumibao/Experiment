import { W, label, type GameLogic } from "../engine";
import { fx, nightSky, pixelCircle } from "../fx";
import { sound } from "../../sound";

const CELL = 10;
const COLS = 18;
const ROWS = 24;
const OY = 18; // room for the HUD above the board

interface Cell {
  x: number;
  y: number;
}

const DIRS: Record<string, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};


/** Lantern Snake: swipe or tap the left/right half to turn. Eat lanterns, don't hit a wall or yourself. */
export function createLanternSnake(): GameLogic {
  fx.reset();
  const flags = new Set<string>();
  let body: Cell[] = [
    { x: 8, y: 12 },
    { x: 7, y: 12 },
    { x: 6, y: 12 },
    { x: 5, y: 12 },
  ];
  let prev: Cell[] = body.map((c) => ({ ...c }));
  let dir: Cell = DIRS.right;
  let queue: Cell[] = [];
  let food: Cell = { x: 13, y: 12 };
  let eaten = 0;
  let acc = 0;
  let interval = 0.16;
  let over = false;
  let time = 0;
  let pointerStart: { x: number; y: number } | null = null;

  const placeFood = () => {
    for (let tries = 0; tries < 200; tries++) {
      const c = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
      if (!body.some((s) => s.x === c.x && s.y === c.y)) {
        food = c;
        return;
      }
    }
  };

  const enqueue = (d: Cell) => {
    const last = queue.length ? queue[queue.length - 1] : dir;
    if (queue.length >= 2) return;
    if (d.x === -last.x && d.y === -last.y) return; // no reversing
    if (d.x === last.x && d.y === last.y) return;
    queue.push(d);
  };

  const tick = () => {
    if (queue.length) dir = queue.shift() as Cell;
    prev = body.map((c) => ({ ...c }));
    const head = { x: body[0].x + dir.x, y: body[0].y + dir.y };
    const hitWall = head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS;
    // The tail moves away this tick, so it is not a collision unless we grow.
    const hitSelf = body.slice(0, -1).some((s) => s.x === head.x && s.y === head.y);
    if (hitWall || hitSelf) {
      over = true;
      fx.shake(4);
      fx.burst(body[0].x * CELL + CELL / 2, OY + body[0].y * CELL + CELL / 2, "#E8B4CB", 16, { speed: 110, gravity: 160 });
      sound.hit();
      sound.lose();
      return;
    }
    body.unshift(head);
    if (head.x === food.x && head.y === food.y) {
      eaten += 1;
      if (eaten >= 12) flags.add("eat12");
      fx.burst(head.x * CELL + CELL / 2, OY + head.y * CELL + CELL / 2, "#F3C969", 12, { speed: 80, star: true, size: 1, gravity: 0 });
      fx.popup(head.x * CELL + CELL / 2, OY + head.y * CELL - 6, "+1", "#FFF6D6");
      sound.catchNote(eaten - 1);
      interval = Math.max(0.075, 0.16 - eaten * 0.0035);
      placeFood();
    } else {
      body.pop();
    }
  };

  const turnRelative = (side: "left" | "right") => {
    const cur = queue.length ? queue[queue.length - 1] : dir;
    const d = side === "left" ? { x: cur.y, y: -cur.x } : { x: -cur.y, y: cur.x };
    enqueue(d);
  };

  return {
    get over() {
      return over;
    },
    get score() {
      return eaten;
    },
    flags,
    update(dt) {
      if (over) return;
      time += dt;
      acc += dt;
      while (acc >= interval && !over) {
        acc -= interval;
        tick();
      }
    },
    draw(g) {
      nightSky(g, { top: "#120C24", bottom: "#24163F", moon: false });
      // Garden grid.
      g.fillStyle = "rgba(211,194,238,0.06)";
      for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y += 1) g.fillRect(x * CELL + 4, OY + y * CELL + 4, 1, 1);
      // Board edge glow.
      g.fillStyle = "rgba(232,180,203,0.35)";
      g.fillRect(0, OY - 1, W, 1);
      g.fillRect(0, OY + ROWS * CELL, W, 1);

      // Lantern food: a round glowing orb with a pulsing halo.
      const pulse = 0.5 + 0.5 * Math.sin(time * 5);
      const lx = food.x * CELL + CELL / 2;
      const ly = OY + food.y * CELL + CELL / 2;
      g.globalAlpha = 0.16 + 0.14 * pulse;
      pixelCircle(g, lx, ly, 8, "#F3C969");
      g.globalAlpha = 1;
      pixelCircle(g, lx, ly, 4, "#F3C969");
      pixelCircle(g, lx, ly, 2, "#FFF6D6");
      g.fillStyle = "#8B6B5A";
      g.fillRect(lx, ly - 6, 1, 2);

      // Snake: interpolated between ticks so it glides instead of stepping.
      const t = Math.min(1, acc / interval);
      const pos = body.map((seg, i) => {
        const from = prev[i] ?? prev[prev.length - 1] ?? seg;
        return { x: from.x + (seg.x - from.x) * t, y: from.y + (seg.y - from.y) * t };
      });
      for (let i = body.length - 1; i >= 0; i--) {
        const p = pos[i];
        const k = i / Math.max(1, body.length - 1);
        const r = Math.round(0xe8 + (0x6e - 0xe8) * k);
        const gg = Math.round(0xb4 + (0x55 - 0xb4) * k);
        const b = Math.round(0xcb + (0xa0 - 0xcb) * k);
        g.fillStyle = `rgb(${r},${gg},${b})`;
        const px = Math.round(p.x * CELL) + 1;
        const py = Math.round(OY + p.y * CELL) + 1;
        g.fillRect(px, py, CELL - 2, CELL - 2);
        if (i === 0) {
          g.fillStyle = "#24153B";
          const eyes = dir.x > 0 ? [[5, 2], [5, 5]] : dir.x < 0 ? [[1, 2], [1, 5]] : dir.y < 0 ? [[2, 1], [5, 1]] : [[2, 5], [5, 5]];
          for (const [ox, oy] of eyes) g.fillRect(px + ox, py + oy, 2, 2);
          g.fillStyle = "rgba(232,140,168,0.7)";
          g.fillRect(px + 1, py + 6, 2, 1);
          g.fillRect(px + 5, py + 6, 2, 1);
        }
      }
      label(g, `${eaten}`, 8, 5);
      label(g, "lanterns", W - 8, 5, "#B9A9D6", "right");
      if (!over && eaten === 0 && time < 4) {
        label(g, "swipe or tap ◀ ▶", W / 2, OY + ROWS * CELL - 12, "#D3C2EE", "center");
      }
    },
    pointer(type, x, y) {
      if (type === "down") {
        pointerStart = { x, y };
        if (over) return;
      } else if (type === "up" && pointerStart) {
        const dx = x - pointerStart.x;
        const dy = y - pointerStart.y;
        pointerStart = null;
        if (Math.max(Math.abs(dx), Math.abs(dy)) > 8) {
          if (Math.abs(dx) > Math.abs(dy)) enqueue(dx > 0 ? DIRS.right : DIRS.left);
          else enqueue(dy > 0 ? DIRS.down : DIRS.up);
          sound.swoosh();
        } else {
          turnRelative(x < W / 2 ? "left" : "right");
        }
      }
    },
    key(code, down) {
      if (!down) return;
      if (code === "ArrowUp" || code === "KeyW") enqueue(DIRS.up);
      if (code === "ArrowDown" || code === "KeyS") enqueue(DIRS.down);
      if (code === "ArrowLeft" || code === "KeyA") enqueue(DIRS.left);
      if (code === "ArrowRight" || code === "KeyD") enqueue(DIRS.right);
    },
  };
}
