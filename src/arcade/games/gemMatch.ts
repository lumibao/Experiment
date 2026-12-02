import { H, W, label, type GameLogic } from "../engine";
import { fx, nightSky } from "../fx";
import { sound } from "../../sound";

const N = 7;
const CELL = 22;
const X0 = Math.round((W - N * CELL) / 2);
const Y0 = 52;
const GEM_COLORS = ["#E8B4CB", "#F3E6C8", "#A992D2", "#7FD1C7", "#F2A65A"];
const MOVES = 25;
const FLASH_S = 0.2;

/** Match-3 on a 7x7 board. Tap a gem, then a neighbour to swap. */
export function createGemMatch(): GameLogic {
  let grid: number[] = [];
  let selected = -1;
  let cursor = 0;
  let moves = MOVES;
  let score = 0;
  let chain = 0;
  let over = false;
  // Cells in the middle of clearing; they flash until removed.
  let clearing: Set<number> = new Set();
  let clearT = 0;
  let shakeT = 0;
  const flags = new Set<string>();

  function randomGem(): number {
    return Math.floor(Math.random() * GEM_COLORS.length);
  }

  /** Fill the board without starting with three in a row. */
  function fresh() {
    grid = new Array(N * N).fill(0);
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        let v = randomGem();
        while (
          (c >= 2 && grid[r * N + c - 1] === v && grid[r * N + c - 2] === v) ||
          (r >= 2 && grid[(r - 1) * N + c] === v && grid[(r - 2) * N + c] === v)
        ) {
          v = randomGem();
        }
        grid[r * N + c] = v;
      }
    }
  }

  /** Every index that is part of a run of three or more. */
  function findMatches(): Set<number> {
    const hit = new Set<number>();
    for (let r = 0; r < N; r++) {
      let run = 1;
      for (let c = 1; c <= N; c++) {
        const same = c < N && grid[r * N + c] === grid[r * N + c - 1];
        if (same) run++;
        else {
          if (run >= 3) for (let k = c - run; k < c; k++) hit.add(r * N + k);
          run = 1;
        }
      }
    }
    for (let c = 0; c < N; c++) {
      let run = 1;
      for (let r = 1; r <= N; r++) {
        const same = r < N && grid[r * N + c] === grid[(r - 1) * N + c];
        if (same) run++;
        else {
          if (run >= 3) for (let k = r - run; k < r; k++) hit.add(k * N + c);
          run = 1;
        }
      }
    }
    return hit;
  }

  /** Remove the flashing cells, drop the rest, and refill from the top. */
  function collapse() {
    for (let c = 0; c < N; c++) {
      const column: number[] = [];
      for (let r = N - 1; r >= 0; r--) {
        if (!clearing.has(r * N + c)) column.push(grid[r * N + c]);
      }
      for (let r = N - 1; r >= 0; r--) {
        const fromBottom = N - 1 - r;
        grid[r * N + c] = fromBottom < column.length ? column[fromBottom] : randomGem();
      }
    }
  }

  /** Start clearing whatever matches, or stop when the board is settled. */
  function resolve() {
    const hit = findMatches();
    if (hit.size === 0) {
      clearing = new Set();
      if (moves <= 0) {
        over = true;
        sound.lose();
      }
      return;
    }
    chain += 1;
    if (chain >= 2) flags.add("chain");
    clearing = hit;
    clearT = FLASH_S;
  }

  function swap(a: number, b: number) {
    if (clearT > 0 || over) return;
    [grid[a], grid[b]] = [grid[b], grid[a]];
    const hit = findMatches();
    if (hit.size === 0) {
      // Not a match: swap back with a small shake.
      [grid[a], grid[b]] = [grid[b], grid[a]];
      shakeT = 0.25;
      sound.bounce();
      return;
    }
    sound.swoosh();
    moves -= 1;
    chain = 0;
    resolve();
  }

  function activate(i: number) {
    if (clearT > 0 || over) return;
    if (selected === -1) {
      selected = i;
      sound.tap();
      return;
    }
    if (selected === i) {
      selected = -1;
      return;
    }
    const ar = Math.floor(selected / N);
    const ac = selected % N;
    const br = Math.floor(i / N);
    const bc = i % N;
    if (Math.abs(ar - br) + Math.abs(ac - bc) === 1) {
      const from = selected;
      selected = -1;
      swap(from, i);
    } else {
      selected = i;
    }
  }

  fresh();

  return {
    get over() {
      return over;
    },
    get score() {
      return score;
    },
    flags,
    update(dt) {
      shakeT = Math.max(0, shakeT - dt);
      if (clearT <= 0) return;
      clearT -= dt;
      if (clearT > 0) return;
      // Clear the flashing cells and score them.
      const gained = clearing.size * 10 * Math.max(1, chain);
      score += gained;
      clearing.forEach((i) => {
        const r = Math.floor(i / N);
        const c = i % N;
        fx.burst(X0 + c * CELL + CELL / 2, Y0 + r * CELL + CELL / 2, GEM_COLORS[grid[i]], 7, { speed: 85, size: 2, gravity: 200 });
      });
      fx.popup(W / 2, Y0 - 10, `+${gained}`, "#F3E6C8");
      if (chain >= 2) fx.popup(W / 2, Y0 + N * CELL + 6, `CHAIN x${chain}`, "#E8B4CB");
      if (chain >= 2) sound.catchNote(chain);
      else sound.pop(1.2);
      collapse();
      clearing = new Set();
      resolve();
    },
    draw(g) {
      nightSky(g, { top: "#0E0A1E", bottom: "#221A3F", moon: false });
      const shake = shakeT > 0 ? Math.round(Math.sin(shakeT * 80) * 2) : 0;
      label(g, `${score}`, 8, 6);
      label(g, `moves ${moves}`, W - 8, 6, moves <= 5 ? "#E8B4CB" : "#D3C2EE", "right");

      g.fillStyle = "rgba(23,17,38,0.9)";
      g.fillRect(X0 - 3 + shake, Y0 - 3, N * CELL + 6, N * CELL + 6);

      const flashOn = Math.floor(performance.now() / 70) % 2 === 0;
      for (let i = 0; i < N * N; i++) {
        const r = Math.floor(i / N);
        const c = i % N;
        const x = X0 + c * CELL + 2 + shake;
        const y = Y0 + r * CELL + 2;
        const size = CELL - 4;
        g.fillStyle = clearing.has(i) ? (flashOn ? "#FBF7FE" : "#5D418A") : GEM_COLORS[grid[i]];
        // Gem: a diamond built from a square with cut corners.
        g.fillRect(x + 2, y, size - 4, size);
        g.fillRect(x, y + 2, size, size - 4);
        g.fillStyle = "rgba(255,255,255,0.45)";
        g.fillRect(x + 3, y + 3, 3, 2);
        g.fillStyle = "rgba(8,6,15,0.25)";
        g.fillRect(x + 2, y + size - 3, size - 4, 2);
      }
      if (selected !== -1) {
        const r = Math.floor(selected / N);
        const c = selected % N;
        const blink = Math.floor(performance.now() / 150) % 2 === 0;
        g.strokeStyle = blink ? "#F3E6C8" : "#D3C2EE";
        g.lineWidth = 1;
        g.strokeRect(X0 + c * CELL + 0.5 + shake, Y0 + r * CELL + 0.5, CELL - 1, CELL - 1);
      }
      label(g, "tap, then tap a neighbour", W / 2, H - 22, "#8E80A8", "center");
      if (chain >= 2) label(g, `chain x${chain}`, W / 2, Y0 - 16, "#F3E6C8", "center");
    },
    pointer(type, x, y) {
      if (type !== "down") return;
      const c = Math.floor((x - X0) / CELL);
      const r = Math.floor((y - Y0) / CELL);
      if (c < 0 || c >= N || r < 0 || r >= N) return;
      cursor = r * N + c;
      activate(cursor);
    },
    key(code, down) {
      if (!down) return;
      const r = Math.floor(cursor / N);
      const c = cursor % N;
      if (code === "ArrowLeft" && c > 0) cursor -= 1;
      else if (code === "ArrowRight" && c < N - 1) cursor += 1;
      else if (code === "ArrowUp" && r > 0) cursor -= N;
      else if (code === "ArrowDown" && r < N - 1) cursor += N;
      else if (code === "Space" || code === "Enter") activate(cursor);
    },
  };
}
