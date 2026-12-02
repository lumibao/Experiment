import { H, W, clamp, label, type GameLogic } from "../engine";
import { fx, nightSky } from "../fx";
import { sound } from "../../sound";

const PADDLE_Y = H - 22;
const PADDLE_H = 6;
const PADDLE_HALF = 19;
const BRICK_W = 18;
const BRICK_H = 8;
const COLS = 9;
const BRICK_COLORS = ["#E8B4CB", "#D3C2EE", "#F3E6C8", "#A992D2", "#8FB8E8", "#9FD8B5"];

interface Brick {
  x: number;
  y: number;
  alive: boolean;
  color: string;
}

/** Star Breaker: keep the star ball in play, break every brick, clear the level. */
export function createStarBreaker(): GameLogic {
  fx.reset();
  const flags = new Set<string>();
  let paddleX = W / 2;
  let paddleTarget = W / 2;
  let leftKey = false;
  let rightKey = false;
  let level = 1;
  let lives = 3;
  let score = 0;
  let broken = 0;
  let clears = 0;
  let over = false;
  let attached = true;
  let bx = W / 2;
  let by = PADDLE_Y - 6;
  let vx = 0;
  let vy = 0;
  let paddleSquash = 0;
  let combo = 0;
  let comboT = 0;
  let trail: { x: number; y: number }[] = [];
  let bricks: Brick[] = [];
  let levelBanner = 0;

  const speed = () => 118 + (level - 1) * 14;

  function buildBricks() {
    const rows = Math.min(6, 3 + level);
    const x0 = Math.round((W - (COLS * (BRICK_W + 2) - 2)) / 2);
    bricks = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < COLS; c++) {
        bricks.push({ x: x0 + c * (BRICK_W + 2), y: 40 + r * (BRICK_H + 2), alive: true, color: BRICK_COLORS[r % BRICK_COLORS.length] });
      }
    }
  }

  function resetBall() {
    attached = true;
    bx = paddleX;
    by = PADDLE_Y - 6;
    vx = 0;
    vy = 0;
    trail = [];
  }

  function launch() {
    if (!attached || over) return;
    attached = false;
    const a = (Math.random() * 0.8 - 0.4);
    vx = Math.sin(a) * speed();
    vy = -Math.cos(a) * speed();
    sound.bounce();
  }

  buildBricks();
  resetBall();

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
      paddleSquash = Math.max(0, paddleSquash - dt * 5);
      comboT = Math.max(0, comboT - dt);
      if (comboT === 0) combo = 0;
      levelBanner = Math.max(0, levelBanner - dt);
      if (leftKey !== rightKey) paddleTarget = clamp(paddleTarget + (rightKey ? 1 : -1) * 190 * dt, PADDLE_HALF, W - PADDLE_HALF);
      paddleX += (paddleTarget - paddleX) * Math.min(1, dt * 16);
      paddleX = clamp(paddleX, PADDLE_HALF, W - PADDLE_HALF);

      if (attached) {
        bx = paddleX;
        by = PADDLE_Y - 6;
        return;
      }

      // Sub-step so a fast ball never tunnels through a brick.
      const total = Math.hypot(vx, vy) * dt;
      const steps = Math.max(1, Math.ceil(total / 1.5));
      const h = dt / steps;
      for (let s = 0; s < steps && !over; s++) {
        bx += vx * h;
        by += vy * h;
        trail.push({ x: bx, y: by });
        if (trail.length > 7) trail.shift();

        if (bx < 3) {
          bx = 3;
          vx = Math.abs(vx);
          sound.bounce();
        } else if (bx > W - 3) {
          bx = W - 3;
          vx = -Math.abs(vx);
          sound.bounce();
        }
        if (by < 3) {
          by = 3;
          vy = Math.abs(vy);
          sound.bounce();
        }

        // Paddle: angle depends on where the ball hits it.
        if (vy > 0 && by + 3 >= PADDLE_Y && by + 3 <= PADDLE_Y + PADDLE_H + 4 && Math.abs(bx - paddleX) < PADDLE_HALF + 3) {
          const off = clamp((bx - paddleX) / PADDLE_HALF, -1, 1);
          const sp = speed();
          vx = off * sp * 0.95;
          vy = -Math.sqrt(Math.max(1, sp * sp - vx * vx));
          by = PADDLE_Y - 4;
          paddleSquash = 0.5;
          sound.bounce();
          fx.burst(bx, PADDLE_Y, "#D3C2EE", 4, { speed: 40, life: 0.3, size: 1, gravity: 60 });
        }

        // Bricks: one per sub-step, bounce off the side with less overlap.
        for (const b of bricks) {
          if (!b.alive) continue;
          if (bx + 3 > b.x && bx - 3 < b.x + BRICK_W && by + 3 > b.y && by - 3 < b.y + BRICK_H) {
            b.alive = false;
            const ox = Math.min(bx + 3 - b.x, b.x + BRICK_W - (bx - 3));
            const oy = Math.min(by + 3 - b.y, b.y + BRICK_H - (by - 3));
            if (ox < oy) vx = -vx;
            else vy = -vy;
            broken += 1;
            combo = comboT > 0 ? combo + 1 : 1;
            comboT = 1.2;
            score += 10 * Math.min(combo, 5);
            if (combo >= 5) flags.add("combo5");
            fx.burst(b.x + BRICK_W / 2, b.y + BRICK_H / 2, b.color, 12, { speed: 90, life: 0.5, size: 2, gravity: 160 });
            fx.popup(b.x + BRICK_W / 2, b.y - 2, `+${10 * Math.min(combo, 5)}`, b.color);
            sound.brick(combo - 1);
            break;
          }
        }
      }

      if (by > H + 4) {
        lives -= 1;
        fx.shake(2);
        sound.hit();
        if (lives <= 0) {
          over = true;
          sound.lose();
          return;
        }
        resetBall();
      }

      if (bricks.every((b) => !b.alive)) {
        clears += 1;
        score += 50;
        level += 1;
        if (level >= 3) flags.add("level3");
        levelBanner = 1.6;
        fx.popup(W / 2, H / 2 - 20, `LEVEL ${level}`, "#F3E6C8");
        fx.burst(W / 2, H / 2, "#F3E6C8", 24, { speed: 120, star: true, size: 2, gravity: 0, life: 0.9 });
        sound.win();
        buildBricks();
        resetBall();
      }
    },
    draw(g) {
      nightSky(g, { top: "#100A20", bottom: "#231640", moon: false });

      // Bricks: a highlight on top and a shadow underneath give them a chunky look.
      for (const b of bricks) {
        if (!b.alive) continue;
        g.fillStyle = b.color;
        g.fillRect(b.x, b.y, BRICK_W, BRICK_H);
        g.fillStyle = "rgba(255,255,255,0.45)";
        g.fillRect(b.x, b.y, BRICK_W, 2);
        g.fillStyle = "rgba(8,6,15,0.35)";
        g.fillRect(b.x, b.y + BRICK_H - 2, BRICK_W, 2);
      }

      // Ball trail and ball.
      trail.forEach((p, i) => {
        g.globalAlpha = (i + 1) / (trail.length + 1) * 0.5;
        g.fillStyle = "#F3E6C8";
        g.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 2, 2);
      });
      g.globalAlpha = 1;
      const bxr = Math.round(bx);
      const byr = Math.round(by);
      g.fillStyle = "rgba(243,230,200,0.3)";
      g.fillRect(bxr - 4, byr - 4, 8, 8);
      g.fillStyle = "#FFF6D6";
      g.fillRect(bxr - 3, byr - 2, 6, 4);
      g.fillRect(bxr - 2, byr - 3, 4, 6);
      g.fillStyle = "#FFFFFF";
      g.fillRect(bxr - 1, byr - 1, 2, 2);

      // Paddle with a squash on each hit.
      const pw = PADDLE_HALF * 2 * (1 + paddleSquash * 0.08);
      const ph = PADDLE_H * (1 - paddleSquash * 0.25);
      const px = Math.round(paddleX - pw / 2);
      const py = Math.round(PADDLE_Y + (PADDLE_H - ph));
      g.fillStyle = "rgba(211,194,238,0.25)";
      g.fillRect(px - 2, py - 2, Math.round(pw) + 4, Math.round(ph) + 4);
      g.fillStyle = "#D3C2EE";
      g.fillRect(px, py, Math.round(pw), Math.round(ph));
      g.fillStyle = "#FBF7FE";
      g.fillRect(px + 3, py, Math.round(pw) - 6, 1);

      // HUD.
      label(g, `${score}`, 8, 6);
      label(g, `LV ${level}`, W / 2, 6, "#D3C2EE", "center");
      for (let i = 0; i < 3; i++) {
        g.fillStyle = i < lives ? "#E8B4CB" : "rgba(232,180,203,0.2)";
        g.fillRect(W - 14 - i * 9, 7, 6, 5);
      }
      if (attached && !over) {
        label(g, "TAP TO LAUNCH", W / 2, PADDLE_Y - 24, "#D3C2EE", "center");
      }
      if (levelBanner > 0) {
        g.globalAlpha = Math.min(1, levelBanner);
        label(g, `LEVEL ${level}`, W / 2, H / 2 + 6, "#F3E6C8", "center");
        g.globalAlpha = 1;
      }
    },
    pointer(type, x) {
      if (type === "down") {
        paddleTarget = clamp(x, PADDLE_HALF, W - PADDLE_HALF);
        launch();
      } else if (type === "move") {
        paddleTarget = clamp(x, PADDLE_HALF, W - PADDLE_HALF);
      }
    },
    key(code, down) {
      if (code === "ArrowLeft" || code === "KeyA") leftKey = down;
      if (code === "ArrowRight" || code === "KeyD") rightKey = down;
      if (down && (code === "Space" || code === "ArrowUp" || code === "KeyW")) launch();
    },
  };
}
