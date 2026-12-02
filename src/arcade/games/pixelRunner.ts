import { H, W, label, rand, type GameLogic } from "../engine";
import { fx, hills, nightSky, sprite } from "../fx";
import { sound } from "../../sound";

const GROUND = H - 60;
const PLAYER_X = 30;
const SCALE = 2;
const PW = 10 * SCALE; // drawn width
const PH = 12 * SCALE; // drawn height
const GRAVITY = 900;
const JUMP_V = -360;
const BUFFER_S = 0.12;

const RUN_A = [
  "..HHHHHH..",
  ".HHHHHHHH.",
  ".HSSSSSSH.",
  ".SKSSSSKS.",
  ".SSSSSSSS.",
  "..SSRRSS..",
  "..BBBBBB..",
  ".BBBBBBBB.",
  ".BBBBBBBB.",
  "..BBBBBB..",
  "..DD..DD..",
  "..DD..DD..",
];
const RUN_B = [...RUN_A.slice(0, 10), ".DDD.DD...", "DD....DD.."];
const HERO_PAL = { H: "#E8B4CB", S: "#F3D5C4", K: "#24153B", R: "#E88CA8", B: "#6E55A0", D: "#3B2358" };

const ROCK = [
  "...LLLL...",
  ".LLLLLLLL.",
  "LLLLLLLLLL",
  "LLLLLLLLLL",
  "DDDDDDDDDD",
];
const ROCK_PAL = { L: "#7A6A99", D: "#3B2D55" };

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
  spin: number;
}

/** Auto-run. Tap to jump over rocks. Bees hover at jump height, so jumping into one ends the run. */
export function createPixelRunner(): GameLogic {
  fx.reset();
  let py = GROUND - PH; // top of the runner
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
  let runT = 0;
  let squashT = 0;
  let lastMilestone = 0;
  let dustT = 0;
  const flags = new Set<string>();

  const speed = () => Math.min(200, 92 + distance * 0.02);
  const scoreNow = () => Math.floor(distance / 20) + coins * 5;

  function spawn() {
    const isBee = distance > 500 && Math.random() < 0.3;
    if (isBee) {
      obstacles.push({ kind: "bee", x: W + 10, w: 14, h: 10, y: GROUND - 40 });
    } else {
      const h = Math.round(rand(12, 22));
      obstacles.push({ kind: "rock", x: W + 10, w: Math.round(rand(14, 22)), h, y: GROUND - h });
    }
    if (Math.random() < 0.5) {
      coinList.push({ x: W + 40, y: GROUND - rand(40, 52), taken: false, spin: 0 });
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
      runT += dt * (speed() / 90);
      squashT = Math.max(0, squashT - dt * 5);
      buffer = Math.max(0, buffer - dt);

      const v = speed();
      distance += v * dt;
      nextObstacle -= v * dt;
      if (nextObstacle <= 0) spawn();

      // Jump with a little input buffer, so an early tap still counts.
      if (buffer > 0 && onGround) {
        vy = JUMP_V;
        onGround = false;
        buffer = 0;
        jumps += 1;
        squashT = -0.4; // stretch on takeoff
        sound.jump();
        fx.burst(PLAYER_X + PW / 2, GROUND, "#D3C2EE", 6, { speed: 40, life: 0.4, size: 2, gravity: 60 });
        if (jumps === 10) flags.add("jumps10");
      }
      vy += GRAVITY * dt;
      py += vy * dt;
      if (py >= GROUND - PH) {
        if (!onGround) {
          squashT = 0.45; // squash on landing
          sound.land();
          fx.burst(PLAYER_X + PW / 2, GROUND, "#A992D2", 5, { speed: 50, life: 0.35, size: 2, gravity: 40 });
        }
        py = GROUND - PH;
        vy = 0;
        onGround = true;
      }

      // Dust puffs while running on the ground.
      dustT -= dt;
      if (onGround && dustT <= 0) {
        dustT = 0.12;
        fx.burst(PLAYER_X + 2, GROUND, "#8E80A8", 1, { speed: 18, life: 0.35, size: 1, gravity: -20 });
      }

      const hit = { x: PLAYER_X + 4, y: py + 4, w: PW - 8, h: PH - 6 };
      obstacles = obstacles.filter((o) => {
        o.x -= v * dt;
        if (o.kind === "bee") o.y += Math.sin(time * 6 + o.x) * 0.4;
        if (o.x + o.w < -10) return false;
        if (hit.x < o.x + o.w && hit.x + hit.w > o.x && hit.y < o.y + o.h && hit.y + hit.h > o.y) {
          over = true;
          fx.shake(4);
          fx.burst(PLAYER_X + PW / 2, py + PH / 2, "#F3E6C8", 14, { speed: 110, life: 0.7, size: 2, gravity: 200 });
          sound.hit();
          sound.lose();
        }
        return true;
      });
      if (over) return;

      coinList = coinList.filter((c) => {
        c.x -= v * dt;
        c.spin += dt * 6;
        if (!c.taken && Math.abs(c.x - (PLAYER_X + PW / 2)) < 12 && Math.abs(c.y - (py + PH / 2)) < 16) {
          c.taken = true;
          coins += 1;
          sound.coin();
          fx.burst(c.x, c.y, "#FFE9A8", 10, { speed: 80, star: true, size: 1, gravity: 0 });
          fx.popup(c.x, c.y - 8, "+5", "#FFE9A8");
        }
        return c.x > -10 && !c.taken;
      });

      const milestone = Math.floor(scoreNow() / 100);
      if (milestone > lastMilestone) {
        lastMilestone = milestone;
        fx.popup(W / 2, 40, `${milestone * 100} m!`, "#F3E6C8");
        fx.burst(PLAYER_X + PW / 2, py, "#F3E6C8", 14, { speed: 90, star: true, size: 2, gravity: 0, life: 0.8 });
        sound.win();
      }
    },
    draw(g) {
      nightSky(g, { top: "#120C24", bottom: "#2A1B4A" });
      hills(g, -distance * 0.12, GROUND - 34, 8, 0.02, "#2A1D45");
      hills(g, -distance * 0.3, GROUND - 16, 5, 0.035, "#1E1636");

      // Ground with moving tufts.
      g.fillStyle = "#3D2F5C";
      g.fillRect(0, GROUND, W, H - GROUND);
      g.fillStyle = "#5D418A";
      g.fillRect(0, GROUND, W, 3);
      g.fillStyle = "#6E55A0";
      for (let x = -((distance * 1) % 16); x < W; x += 16) {
        g.fillRect(Math.round(x), GROUND - 1, 4, 1);
        g.fillRect(Math.round(x) + 2, GROUND - 2, 2, 1);
      }
      g.fillStyle = "#2A1D45";
      for (let x = -((distance * 0.6) % 24); x < W; x += 24) {
        g.fillRect(Math.round(x), GROUND + 8, 6, 1);
      }

      for (const c of coinList) {
        const w = Math.max(1, Math.round(Math.abs(Math.cos(c.spin)) * 8));
        g.fillStyle = "#F3C969";
        g.fillRect(Math.round(c.x) - Math.round(w / 2), Math.round(c.y) - 4, w, 8);
        g.fillStyle = "#FFF6D6";
        g.fillRect(Math.round(c.x) - Math.round(w / 2), Math.round(c.y) - 4, 1, 3);
      }

      for (const o of obstacles) {
        if (o.kind === "rock") {
          sprite(g, ROCK, ROCK_PAL, Math.round(o.x), Math.round(o.y), 1, {
            sx: o.w / 10,
            sy: o.h / 5,
          });
        } else {
          const flap = Math.sin(time * 40) > 0;
          g.fillStyle = "#FBF7FE";
          g.globalAlpha = 0.85;
          g.fillRect(Math.round(o.x) + 4, Math.round(o.y) - (flap ? 4 : 2), 5, 3);
          g.globalAlpha = 1;
          g.fillStyle = "#FFE9A8";
          g.fillRect(Math.round(o.x), Math.round(o.y), 14, 8);
          g.fillStyle = "#2A1D45";
          g.fillRect(Math.round(o.x) + 3, Math.round(o.y), 2, 8);
          g.fillRect(Math.round(o.x) + 8, Math.round(o.y), 2, 8);
          g.fillRect(Math.round(o.x) + 12, Math.round(o.y) + 2, 2, 2);
        }
      }

      // Runner: run cycle, squash on takeoff/landing, shadow on the ground.
      const shadowW = onGround ? PW - 4 : Math.max(6, PW - 4 - (GROUND - PH - py) * 0.12);
      g.fillStyle = "rgba(8,6,15,0.45)";
      g.fillRect(Math.round(PLAYER_X + PW / 2 - shadowW / 2), GROUND - 1, Math.round(shadowW), 2);
      const frame = onGround && Math.floor(runT * 2) % 2 === 1 ? RUN_B : RUN_A;
      const sx = squashT > 0 ? 1 + squashT * 0.25 : 1 + squashT * 0.15;
      const sy = squashT > 0 ? 1 - squashT * 0.3 : 1 - squashT * 0.2;
      const drawW = PW * sx;
      const drawH = PH * sy;
      sprite(g, frame, HERO_PAL, Math.round(PLAYER_X + PW / 2 - drawW / 2), Math.round(py + PH - drawH), SCALE, {
        sx: sx,
        sy: sy,
      });

      if (squashT === 0 && !onGround) {
        g.fillStyle = "#F3E6C8";
        g.globalAlpha = 0.6;
        g.fillRect(PLAYER_X - 4, Math.round(py + PH / 2), 3, 1);
        g.fillRect(PLAYER_X - 8, Math.round(py + PH / 2) + 4, 4, 1);
        g.globalAlpha = 1;
      }

      label(g, `${scoreNow()} m`, 8, 6);
      g.fillStyle = "#F3C969";
      g.fillRect(W - 40, 8, 4, 4);
      label(g, `${coins}`, W - 32, 6);
    },
    pointer(type) {
      if (type === "down") jump();
    },
    key(code, down) {
      if (down && (code === "Space" || code === "ArrowUp" || code === "KeyW")) jump();
    },
  };
}
