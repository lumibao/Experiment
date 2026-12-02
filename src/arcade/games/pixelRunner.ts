import { H, W, backdrop, label, rand, type GameLogic } from "../engine";

const GROUND = H - 60;
const PLAYER_X = 34;
const GRAVITY = 900;
const JUMP_V = -340;
const BUFFER_S = 0.12;

interface Obstacle {
  kind: "rock" | "bee";
  x: number;
  w: number;
  h: number;
  y: number; // top edge
}
interface Coin {
  x: number;
  y: number;
  taken: boolean;
}

/** Auto-run. Tap to jump over rocks. Bees hover at jump height, so jumping into one ends the run. */
export function createPixelRunner(): GameLogic {
  let py = GROUND - 16; // top of the runner
  let vy = 0;
  let onGround = true;
  let buffer = 0;
  let distance = 0;
  let coins = 0;
  let jumps = 0;
  let nextObstacle = 140;
  let obstacles: Obstacle[] = [];
  let coinList: Coin[] = [];
  let over = false;
  let time = 0;
  const flags = new Set<string>();

  const speed = () => Math.min(200, 92 + distance * 0.02);
  const scoreNow = () => Math.floor(distance / 20) + coins * 5;

  function spawn() {
    const isBee = distance > 500 && Math.random() < 0.3;
    if (isBee) {
      obstacles.push({ kind: "bee", x: W + 10, w: 12, h: 8, y: GROUND - 34 });
    } else {
      const h = Math.round(rand(10, 22));
      obstacles.push({ kind: "rock", x: W + 10, w: Math.round(rand(10, 18)), h, y: GROUND - h });
    }
    if (Math.random() < 0.5) {
      coinList.push({ x: W + 40, y: GROUND - rand(34, 44), taken: false });
    }
    nextObstacle = rand(70, 130);
  }

  function jump() {
    if (over) return;
    buffer = BUFFER_S;
  }

  return {
    get over() {
      return over;
    },
    get score() {
      return scoreNow();
    },
    flags,
    update(dt) {
      if (over) return;
      time += dt;
      const v = speed();
      distance += v * dt;

      if (buffer > 0) buffer = Math.max(0, buffer - dt);
      if (buffer > 0 && onGround) {
        vy = JUMP_V;
        onGround = false;
        buffer = 0;
        jumps += 1;
        if (jumps >= 10) flags.add("jumps10");
      }
      if (!onGround) {
        vy += GRAVITY * dt;
        py += vy * dt;
        if (py >= GROUND - 16) {
          py = GROUND - 16;
          vy = 0;
          onGround = true;
        }
      }

      nextObstacle -= v * dt;
      if (nextObstacle <= 0) spawn();

      for (const o of obstacles) o.x -= v * dt;
      for (const c of coinList) c.x -= v * dt;
      obstacles = obstacles.filter((o) => o.x + o.w > -10);
      coinList = coinList.filter((c) => c.x > -10 && !c.taken);

      // Player box.
      const pl = PLAYER_X + 2;
      const pr = PLAYER_X + 12;
      const pt = py + 1;
      const pb = py + 15;
      for (const o of obstacles) {
        if (pr > o.x + 1 && pl < o.x + o.w - 1 && pb > o.y + 1 && pt < o.y + o.h - 1) {
          over = true;
          return;
        }
      }
      for (const c of coinList) {
        if (Math.abs(c.x - (pl + pr) / 2) < 9 && Math.abs(c.y - (pt + pb) / 2) < 10) {
          c.taken = true;
          coins += 1;
        }
      }
    },
    draw(g) {
      backdrop(g, "#171126", "#0B0914");
      // Moon and far hills drift slowly.
      g.fillStyle = "#F3E6C8";
      g.fillRect(140, 24, 14, 14);
      g.fillStyle = "#171126";
      g.fillRect(144, 22, 12, 12);
      const drift = (distance * 0.15) % 60;
      g.fillStyle = "#24153B";
      for (let x = -60; x < W + 60; x += 60) {
        g.beginPath();
        g.moveTo(x - drift, GROUND);
        g.lineTo(x + 26 - drift, GROUND - 26);
        g.lineTo(x + 52 - drift, GROUND);
        g.fill();
      }
      // Ground with scrolling pixel stripes.
      g.fillStyle = "#2F6B4F";
      g.fillRect(0, GROUND, W, H - GROUND);
      g.fillStyle = "#3E8A63";
      g.fillRect(0, GROUND, W, 3);
      g.fillStyle = "#245240";
      const stripe = distance % 16;
      for (let x = -16; x < W + 16; x += 16) g.fillRect(x - stripe, GROUND + 12, 6, 2);

      for (const c of coinList) {
        g.fillStyle = "#F3E6C8";
        g.fillRect(c.x - 3, c.y - 3, 6, 6);
        g.fillStyle = "#F2A65A";
        g.fillRect(c.x - 1, c.y - 1, 2, 2);
      }
      for (const o of obstacles) {
        if (o.kind === "rock") {
          g.fillStyle = "#8E80A8";
          g.fillRect(o.x, o.y, o.w, o.h);
          g.fillStyle = "#A992D2";
          g.fillRect(o.x + 2, o.y + 2, o.w - 6, 2);
        } else {
          const wing = Math.floor(time * 16) % 2 === 0;
          g.fillStyle = "#F3E6C8";
          g.fillRect(o.x, o.y, o.w, o.h);
          g.fillStyle = "#24153B";
          g.fillRect(o.x + 2, o.y, 2, o.h);
          g.fillRect(o.x + 7, o.y, 2, o.h);
          g.fillStyle = "#D3C2EE";
          g.fillRect(o.x + 3, wing ? o.y - 3 : o.y - 1, 6, 2);
        }
      }

      // The runner: head, body, and legs that alternate while on the ground.
      const leg = onGround && Math.floor(time * 10) % 2 === 0;
      g.fillStyle = "#E8B4CB";
      g.fillRect(PLAYER_X + 3, py, 8, 6);
      g.fillStyle = "#5D418A";
      g.fillRect(PLAYER_X + 2, py - 1, 10, 2);
      g.fillStyle = "#D3C2EE";
      g.fillRect(PLAYER_X + 3, py + 6, 8, 5);
      g.fillStyle = "#24153B";
      g.fillRect(PLAYER_X + 3, py + 11, 3, 5);
      g.fillRect(PLAYER_X + 8, py + 11, 3, 5);
      if (leg) g.fillRect(PLAYER_X + 3, py + 13, 3, 3);

      label(g, `${Math.floor(distance / 20)}m`, 8, 6);
      label(g, `coins ${coins}`, W - 8, 6, "#F3E6C8", "right");
    },
    pointer(type) {
      if (type === "down") jump();
    },
    key(code, down) {
      if (down && (code === "Space" || code === "ArrowUp" || code === "KeyW")) jump();
    },
  };
}
