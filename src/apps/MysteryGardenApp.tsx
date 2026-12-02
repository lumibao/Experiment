import { useEffect, useRef, useState } from "react";
import { ChevronLeft, Sparkles, X } from "lucide-react";
import { DEFAULT_FLOWER_URL, MYSTERY_MAIN_MESSAGE, MYSTERY_SECRET_MESSAGE } from "../types";
import { PixelHeart, PixelStar } from "../components/PixelArt";
import { sound } from "../sound";

interface MysteryGardenAppProps {
  onBack: () => void;
}

type RGB = [number, number, number];
interface Palette {
  top: RGB;
  mid: RGB;
  bottom: RGB;
  far: RGB;
  near: RGB;
  glow: RGB;
  stars: number;
  moon: number;
  firefly: number;
}

/** Each ordinary flower keeps one gentle note. The special flower keeps the secret message. */
const GARDEN_NOTES = [
  "Some days are heavy. Let this little bloom remind you to breathe slowly.",
  "The sky here keeps changing, and so do you, in the best way.",
  "Small things are still worth noticing. You noticed this one.",
  "Rest is part of growing, too. You don't have to rush it.",
  "Take the long way home sometimes. The view is worth it.",
  "Even the quietest garden hums with life after dark.",
  "Be a little kinder to yourself today. You've earned it.",
  "Morning always comes back, soft and lavender, when you need it.",
];

/** Layout is relative to the canvas, so the scene fits any phone width. */
const TULIPS = [
  { fx: 0.12, fy: 0.7, s: 1.0, hue: 0 },
  { fx: 0.27, fy: 0.83, s: 1.2, hue: 1 },
  { fx: 0.41, fy: 0.64, s: 0.85, hue: 2 },
  { fx: 0.6, fy: 0.66, s: 0.9, hue: 0 },
  { fx: 0.75, fy: 0.84, s: 1.15, hue: 1 },
  { fx: 0.89, fy: 0.68, s: 0.95, hue: 2 },
  { fx: 0.2, fy: 0.5, s: 0.66, hue: 2 },
  { fx: 0.8, fy: 0.48, s: 0.66, hue: 0 },
];

/** Mushrooms along the front edge. fx/fy are fractions of the scene; s is scale. */
const MUSHROOMS = [
  { fx: 0.07, fy: 0.92, s: 1 },
  { fx: 0.93, fy: 0.93, s: 1.1 },
];

const MOON_NOTE = "The moon has kept an eye on this garden for a long time. Tonight it looks a little happier.";
const MUSHROOM_NOTE = "Mushrooms like company. This one bounced because it's glad you came by.";
/** Hidden notes under the stone. Each tap reveals the next one. */
const HIDDEN_NOTES = [
  "You found the hidden stone. Curious people always find the best little things.",
  "Psst. Every garden keeps one secret for the person who stops to look closely.",
  "Keep looking. Small wonders are easier to see when you slow down.",
];

const HUES = [
  { top: "#CDB5F0", bottom: "#5D418A", hi: "#EADCFB" },
  { top: "#F2C4D8", bottom: "#8A4F93", hi: "#FBE3EE" },
  { top: "#B9A0F0", bottom: "#3F2A74", hi: "#DCCBFA" },
];

const NIGHT: Omit<Palette, never> = {
  top: [5, 3, 12],
  mid: [14, 9, 34],
  bottom: [34, 22, 66],
  far: [22, 14, 44],
  near: [12, 8, 26],
  glow: [92, 66, 140],
  stars: 1,
  moon: 1,
  firefly: 0.9,
};

/** Sky keyframes across the local day. Values blend smoothly between them. */
const KEYS: Array<{ h: number; p: Palette }> = [
  { h: 0, p: NIGHT },
  {
    h: 5.5,
    p: { top: [72, 60, 132], mid: [150, 118, 190], bottom: [236, 176, 200], far: [120, 100, 170], near: [84, 62, 128], glow: [243, 230, 200], stars: 0.2, moon: 0.15, firefly: 0.4 },
  },
  {
    h: 9,
    p: { top: [146, 132, 212], mid: [196, 176, 230], bottom: [242, 218, 232], far: [156, 138, 200], near: [106, 82, 150], glow: [255, 242, 216], stars: 0, moon: 0, firefly: 0.08 },
  },
  {
    h: 16.5,
    p: { top: [140, 126, 206], mid: [190, 170, 226], bottom: [240, 214, 230], far: [150, 132, 196], near: [102, 78, 146], glow: [255, 240, 214], stars: 0, moon: 0, firefly: 0.08 },
  },
  {
    h: 18.5,
    p: { top: [58, 36, 102], mid: [122, 74, 147], bottom: [227, 150, 176], far: [96, 62, 124], near: [60, 38, 84], glow: [243, 200, 140], stars: 0.5, moon: 0.5, firefly: 0.7 },
  },
  { h: 20.5, p: NIGHT },
  { h: 24, p: NIGHT },
];

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}
function lerpRGB(a: RGB, b: RGB, t: number): RGB {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}
function paletteAt(hour: number): Palette {
  let i = 0;
  while (i < KEYS.length - 2 && hour >= KEYS[i + 1].h) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const raw = Math.min(1, Math.max(0, (hour - a.h) / (b.h - a.h)));
  const t = raw * raw * (3 - 2 * raw); // smoothstep
  return {
    top: lerpRGB(a.p.top, b.p.top, t),
    mid: lerpRGB(a.p.mid, b.p.mid, t),
    bottom: lerpRGB(a.p.bottom, b.p.bottom, t),
    far: lerpRGB(a.p.far, b.p.far, t),
    near: lerpRGB(a.p.near, b.p.near, t),
    glow: lerpRGB(a.p.glow, b.p.glow, t),
    stars: lerp(a.p.stars, b.p.stars, t),
    moon: lerp(a.p.moon, b.p.moon, t),
    firefly: lerp(a.p.firefly, b.p.firefly, t),
  };
}
const rgb = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

function phaseLabel(hour: number) {
  if (hour >= 5 && hour < 8) return "early morning";
  if (hour >= 8 && hour < 17) return "day";
  if (hour >= 17 && hour < 20) return "evening";
  return "night";
}

function makeSprite(r: number, g: number, b: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  if (ctx) {
    const grd = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, `rgba(${r},${g},${b},1)`);
    grd.addColorStop(0.3, `rgba(${r},${g},${b},0.45)`);
    grd.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 64, 64);
  }
  return c;
}

/** Deterministic pseudo-random so the sky looks the same each visit. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  rot: number;
  vr: number;
  color: string;
  spark: boolean;
}

interface TulipState {
  bloom: number;
  target: number;
  openUntil: number;
  ph: number;
}

interface Scene {
  w: number;
  h: number;
  dpr: number;
  t: number;
  lastFrame: number;
  tulips: TulipState[];
  petals: Petal[];
  stars: Array<{ x: number; y: number; s: number; ph: number }>;
  fireflies: Array<{ x: number; y: number; ph: number; sp: number }>;
  /** Fireflies that were tapped and flew off (age < 0 = at rest). */
  flee: Array<{ ox: number; oy: number; vx: number; vy: number; age: number }>;
  ffPos: Array<{ x: number; y: number } | undefined>;
  ripples: Array<{ x: number; y: number; t: number }>;
  shroomT: number[];
  moonGlow: number;
  hiddenNext: number;
  goldSprite: HTMLCanvasElement | null;
  lavSprite: HTMLCanvasElement | null;
  secretPulse: number;
  nextPetalAt: number;
  raf: number;
}

interface Layout {
  tulips: Array<{ x: number; base: number; s: number; stem: number; headY: number; hue: number }>;
  card: { x: number; y: number; w: number; h: number };
}

function layout(w: number, h: number): Layout {
  const scale = Math.min(1.2, Math.max(0.75, Math.min(w / 390, h / 520)));
  const stemBase = Math.min(140, Math.max(56, h * 0.16));
  const tulips = TULIPS.map((t) => {
    const s = t.s * scale;
    const stem = stemBase * s;
    const base = t.fy * h;
    return { x: t.fx * w, base, s, stem, headY: base - stem, hue: t.hue };
  });
  const ch = Math.min(h * 0.42, w * 0.5 * 1.5);
  const cw = ch / 1.5;
  return { tulips, card: { x: w / 2 - cw / 2, y: h * 0.3 - ch / 2, w: cw, h: ch } };
}

function isLowEnd() {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return (navigator.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
}

function drawCup(ctx: CanvasRenderingContext2D, cx: number, by: number, w: number, h: number, pinch: number) {
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, by);
  ctx.bezierCurveTo(cx - w / 2, by - h * 0.55, cx - w * 0.3 * pinch, by - h, cx, by - h);
  ctx.bezierCurveTo(cx + w * 0.3 * pinch, by - h, cx + w / 2, by - h * 0.55, cx + w / 2, by);
  ctx.quadraticCurveTo(cx, by + h * 0.14, cx - w / 2, by);
  ctx.closePath();
}

export function MysteryGardenApp({ onBack }: MysteryGardenAppProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<Scene | null>(null);
  const flowerRef = useRef<HTMLImageElement | null>(null);
  const reducedRef = useRef(false);
  // Actions shared by taps and the keyboard/screen-reader buttons.
  const actionsRef = useRef<{ bloom: (i: number) => void; secret: () => void } | null>(null);
  const [phase, setPhase] = useState(() => phaseLabel(new Date().getHours()));
  const [note, setNote] = useState<{ key: number; text: string }>({ key: 0, text: MYSTERY_MAIN_MESSAGE });
  const [secretOpen, setSecretOpen] = useState(false);
  const [secretKey, setSecretKey] = useState(0);
  const [reduced, setReduced] = useState(false);

  // Keep the header label in step with the device clock.
  useEffect(() => {
    const id = window.setInterval(() => setPhase(phaseLabel(new Date().getHours())), 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      reducedRef.current = mq.matches;
      setReduced(mq.matches);
    };
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  // The special flower image.
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      flowerRef.current = img;
    };
    img.src = DEFAULT_FLOWER_URL;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const low = isLowEnd();
    const fps = low ? 30 : 60;
    const rand = seeded(20240225);

    const scene: Scene = {
      w: 0,
      h: 0,
      dpr: 1,
      t: 0,
      lastFrame: 0,
      tulips: TULIPS.map((_, i) => ({ bloom: 0, target: 0, openUntil: 0, ph: i * 1.7 + 0.4 })),
      petals: [],
      stars: Array.from({ length: low ? 40 : 72 }, () => ({ x: rand(), y: rand() * 0.62, s: rand() > 0.85 ? 2 : 1, ph: rand() * 6.28 })),
      fireflies: Array.from({ length: low ? 8 : 18 }, () => ({ x: 0.08 + rand() * 0.84, y: 0.3 + rand() * 0.55, ph: rand() * 6.28, sp: 0.4 + rand() * 0.5 })),
      flee: Array.from({ length: low ? 8 : 18 }, () => ({ ox: 0, oy: 0, vx: 0, vy: 0, age: -1 })),
      ffPos: [],
      ripples: [],
      shroomT: MUSHROOMS.map(() => -100),
      moonGlow: 0,
      hiddenNext: 0,
      goldSprite: makeSprite(243, 230, 200),
      lavSprite: makeSprite(211, 194, 238),
      secretPulse: 0,
      nextPetalAt: 0,
      raf: 0,
    };
    sceneRef.current = scene;

    const resize = () => {
      // Layout size, not the transformed rect: the app's open animation scales the phone briefly.
      const dpr = Math.min(window.devicePixelRatio || 1, low ? 1.25 : 2);
      scene.w = Math.max(1, Math.round(container.clientWidth));
      scene.h = Math.max(1, Math.round(container.clientHeight));
      scene.dpr = dpr;
      canvas.width = Math.round(scene.w * dpr);
      canvas.height = Math.round(scene.h * dpr);
      if (reducedRef.current) draw(performance.now(), true);
    };

    const spawnBurst = (x: number, y: number, color: string, count: number, spark: boolean) => {
      for (let i = 0; i < count && scene.petals.length < 90; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
        const sp = (40 + Math.random() * 70) * (scene.h / 500);
        scene.petals.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0,
          max: spark ? 1.1 + Math.random() * 0.6 : 2.4 + Math.random() * 1.6,
          size: spark ? 2 : 3 + Math.random() * 2.5,
          rot: Math.random() * 6.28,
          vr: (Math.random() - 0.5) * 4,
          color,
          spark,
        });
      }
    };

    const draw = (now: number, forceStatic = false) => {
      const { w, h, dpr } = scene;
      if (!w || !h) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const dtRaw = scene.lastFrame ? (now - scene.lastFrame) / 1000 : 0;
      scene.lastFrame = now;
      const dt = forceStatic ? 0 : Math.min(0.05, dtRaw);
      if (!forceStatic) scene.t += dt;
      const t = scene.t;
      const still = reducedRef.current;
      const motion = still ? 0 : 1;

      const hour = new Date().getHours() + new Date().getMinutes() / 60;
      const p = paletteAt(hour);
      const lay = layout(w, h);
      const horizon = h * 0.58;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Sky
      const sky = ctx.createLinearGradient(0, 0, 0, horizon + h * 0.04);
      sky.addColorStop(0, rgb(p.top));
      sky.addColorStop(0.55, rgb(p.mid));
      sky.addColorStop(1, rgb(p.bottom));
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Soft glow near the horizon (evening gold, dawn lavender)
      if (scene.goldSprite) {
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.35 + p.firefly * 0.15;
        ctx.drawImage(scene.goldSprite, w * 0.5 - h * 0.42, horizon - h * 0.42, h * 0.84, h * 0.84);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
      }

      // Stars
      if (p.stars > 0.02) {
        for (const st of scene.stars) {
          const tw = still ? 0.8 : 0.55 + 0.45 * Math.sin(t * 1.3 + st.ph);
          ctx.fillStyle = `rgba(243,230,200,${(p.stars * tw * 0.9).toFixed(3)})`;
          ctx.fillRect(Math.round(st.x * w), Math.round(st.y * h), st.s, st.s);
        }
      }

      // Moon
      if (p.moon > 0.02) {
        const mx = w * 0.8;
        const my = h * 0.15;
        const mr = Math.max(14, Math.min(w, h) * 0.055);
        if (scene.lavSprite) {
          ctx.globalAlpha = p.moon * 0.6;
          ctx.drawImage(scene.lavSprite, mx - mr * 3, my - mr * 3, mr * 6, mr * 6);
        }
        ctx.globalAlpha = p.moon;
        ctx.fillStyle = "#F3E6C8";
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(160,140,120,0.25)";
        ctx.beginPath();
        ctx.arc(mx - mr * 0.3, my - mr * 0.2, mr * 0.22, 0, Math.PI * 2);
        ctx.arc(mx + mr * 0.35, my + mr * 0.25, mr * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Moon glow after a tap
      if (scene.moonGlow > 0.01 && scene.lavSprite) {
        const mr2 = Math.max(14, Math.min(w, h) * 0.055);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = Math.min(1, scene.moonGlow * 0.9);
        ctx.drawImage(scene.lavSprite, w * 0.8 - mr2 * 4, h * 0.15 - mr2 * 4, mr2 * 8, mr2 * 8);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
      }
      if (!still) scene.moonGlow = Math.max(0, scene.moonGlow - dt * 0.8);

      // Far hills (layered scenery)
      const hill = (base: number, amp: number, freq: number, phs: number, color: string) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w + 8; x += 8) {
          const y = base - amp * (Math.sin(x * freq + phs) * 0.6 + Math.sin(x * freq * 2.3 + phs * 2) * 0.4);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      };
      hill(h * 0.5, h * 0.05, 0.012, 1.2, rgb(p.far, 0.92));
      hill(h * 0.54, h * 0.035, 0.02, 2.7, rgb(p.near, 0.85));

      // Ground
      const ground = ctx.createLinearGradient(0, horizon, 0, h);
      ground.addColorStop(0, rgb(p.near));
      ground.addColorStop(1, "#0A0614");
      ctx.fillStyle = ground;
      ctx.fillRect(0, horizon, w, h - horizon);

      // River with animated water, shine, and tap ripples
      const ry = h * 0.6;
      const rh = h * 0.05;
      ctx.beginPath();
      for (let x = 0; x <= w + 8; x += 8) {
        const y = ry + Math.sin(x * 0.02 + t * 1.2) * 2 * motion;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let x = w + 8; x >= 0; x -= 8) {
        ctx.lineTo(x, ry + rh + Math.sin(x * 0.02 + t * 1.2 + 1) * 2 * motion);
      }
      ctx.closePath();
      ctx.fillStyle = "rgba(70, 95, 160, 0.6)";
      ctx.fill();
      ctx.fillStyle = "rgba(211, 194, 238, 0.35)";
      for (let k = 0; k < 10; k++) {
        const sx = (k * (w / 10) + t * 30 * motion) % w;
        ctx.fillRect(Math.round(sx), Math.round(ry + rh * 0.45 + Math.sin(sx * 0.02 + t) * 1.5 * motion), 6, 1);
      }
      if (!still) {
        scene.ripples = scene.ripples.filter((r) => {
          r.t += dt;
          return r.t < 1.6;
        });
      }
      for (const r of scene.ripples) {
        ctx.strokeStyle = `rgba(211, 194, 238, ${((1 - r.t / 1.6) * 0.6).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, 4 + r.t * 60, 1.5 + r.t * 14, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Winding path (pixel stones)
      ctx.fillStyle = "rgba(211,194,238,0.1)";
      ctx.beginPath();
      ctx.moveTo(w * 0.42, h);
      ctx.lineTo(w * 0.58, h);
      ctx.lineTo(w * 0.53, horizon + h * 0.02);
      ctx.lineTo(w * 0.47, horizon + h * 0.02);
      ctx.closePath();
      ctx.fill();
      for (let i = 0; i < 9; i++) {
        const f = i / 9;
        const yy = horizon + h * 0.02 + (h - horizon) * f * f;
        const xx = w * 0.5 + Math.sin(i * 1.7) * w * 0.03 * f;
        ctx.fillStyle = `rgba(211,194,238,${(0.08 + f * 0.12).toFixed(3)})`;
        ctx.fillRect(Math.round(xx - 3 - f * 6), Math.round(yy), Math.round(6 + f * 12), Math.max(2, Math.round(2 + f * 4)));
      }

      // Small wooden bridge over the river
      const bw = w * 0.14;
      const bx = w * 0.5 - bw / 2;
      ctx.fillStyle = "rgba(120, 84, 60, 0.95)";
      ctx.fillRect(Math.round(bx), Math.round(ry - 2), Math.round(bw), Math.round(rh + 4));
      ctx.fillStyle = "rgba(70, 48, 36, 0.95)";
      for (let k = 0; k < bw; k += 6) ctx.fillRect(Math.round(bx + k), Math.round(ry - 2), 1, Math.round(rh + 4));
      ctx.fillRect(Math.round(bx), Math.round(ry - 6), Math.round(bw), 2);
      ctx.fillRect(Math.round(bx), Math.round(ry + rh + 2), Math.round(bw), 2);

      // Hidden stone (twinkles faintly)
      const stx = w * 0.7;
      const sty = h * 0.57;
      ctx.fillStyle = "rgba(110, 85, 160, 0.9)";
      ctx.fillRect(Math.round(stx - 4), Math.round(sty - 3), 8, 5);
      ctx.fillStyle = `rgba(243, 230, 200, ${(0.25 + 0.45 * Math.abs(Math.sin(t * 1.8))).toFixed(3)})`;
      ctx.fillRect(Math.round(stx - 2), Math.round(sty - 3), 2, 1);

      // Mushrooms (bounce when tapped)
      MUSHROOMS.forEach((m, mi) => {
        const mx = m.fx * w;
        const my = m.fy * h;
        const since = t - scene.shroomT[mi];
        const bounce = !still && since >= 0 && since < 0.6 ? -Math.sin((since / 0.6) * Math.PI) * 5 : 0;
        ctx.fillStyle = "#E9DDF5";
        ctx.fillRect(Math.round(mx - 2 * m.s), Math.round(my - 8 * m.s), Math.round(4 * m.s), Math.round(8 * m.s));
        ctx.fillStyle = "#E8B4CB";
        ctx.beginPath();
        ctx.ellipse(mx, my - 8 * m.s + bounce, 9 * m.s, 6 * m.s, 0, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = "#FBF7FE";
        ctx.fillRect(Math.round(mx - 4 * m.s), Math.round(my - 11 * m.s + bounce), 2, 2);
        ctx.fillRect(Math.round(mx + 2 * m.s), Math.round(my - 10 * m.s + bounce), 2, 2);
      });

      // Special framed flower (center, stays put)
      const c = lay.card;
      const haloStrength = 0.45 + scene.secretPulse * 0.5 + p.firefly * 0.15;
      if (scene.lavSprite) {
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = Math.min(1, haloStrength);
        ctx.drawImage(scene.lavSprite, c.x - c.w * 0.35, c.y - c.h * 0.2, c.w * 1.7, c.h * 1.4);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
      }
      const floatY = Math.sin(t * 0.7) * 2 * motion;
      ctx.fillStyle = "rgba(14,9,26,0.9)";
      ctx.strokeStyle = "rgba(211,194,238,0.55)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect?.(c.x - 4, c.y + floatY - 4, c.w + 8, c.h + 8, 22);
      if (!ctx.roundRect) ctx.rect(c.x - 4, c.y + floatY - 4, c.w + 8, c.h + 8);
      ctx.fill();
      ctx.stroke();
      const img = flowerRef.current;
      if (img) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect?.(c.x, c.y + floatY, c.w, c.h, 18);
        if (!ctx.roundRect) ctx.rect(c.x, c.y + floatY, c.w, c.h);
        ctx.clip();
        ctx.drawImage(img, c.x, c.y + floatY, c.w, c.h);
        ctx.restore();
      } else {
        ctx.fillStyle = "rgba(211,194,238,0.2)";
        ctx.fillRect(c.x, c.y + floatY, c.w, c.h);
      }

      // Tulips, drawn back to front
      const order = lay.tulips.map((tu, i) => ({ tu, i })).sort((a, b) => a.tu.base - b.tu.base);
      const windAmp = 7 + h * 0.012;
      for (const { tu, i } of order) {
        const st = scene.tulips[i];
        if (!still && now) {
          if (scene.t > st.openUntil && st.openUntil > 0) st.target = 0;
          const k = Math.min(1, dt * 2.6);
          st.bloom += (st.target - st.bloom) * k;
          if (Math.abs(st.target - st.bloom) < 0.003) st.bloom = st.target;
        }
        const b = still ? st.target : st.bloom;
        const sway =
          windAmp * tu.s * motion * Math.sin(t * 0.9 + st.ph) * (0.6 + 0.4 * Math.sin(t * 0.31 + st.ph * 1.7));
        const topX = tu.x + sway;
        const topY = tu.headY;
        const hue = HUES[tu.hue];

        // Stem
        ctx.strokeStyle = "#2E2350";
        ctx.lineWidth = Math.max(1.4, 2.2 * tu.s);
        ctx.beginPath();
        ctx.moveTo(tu.x, tu.base);
        ctx.quadraticCurveTo(tu.x + sway * 0.25, tu.base - tu.stem * 0.5, topX, topY + 3 * tu.s);
        ctx.stroke();

        // Leaf
        const leafY = tu.base - tu.stem * 0.42;
        const lean = sway * 0.3;
        ctx.fillStyle = "rgba(66,96,96,0.85)";
        ctx.beginPath();
        ctx.moveTo(tu.x + lean * 0.4, leafY);
        ctx.quadraticCurveTo(tu.x - 9 * tu.s + lean * 0.3, leafY - 12 * tu.s, tu.x - 14 * tu.s, leafY - 2 * tu.s);
        ctx.quadraticCurveTo(tu.x - 6 * tu.s, leafY + 3 * tu.s, tu.x + lean * 0.4, leafY);
        ctx.fill();

        // Head: bud when closed, cup when open
        const hw = 16 * tu.s * (0.6 + 0.4 * b);
        const hh = 24 * tu.s * (0.55 + 0.45 * b);
        const pinch = 0.55 + 0.6 * b;
        const by = topY + 3 * tu.s;
        const grad = ctx.createLinearGradient(0, by - hh, 0, by);
        grad.addColorStop(0, hue.top);
        grad.addColorStop(1, hue.bottom);
        ctx.fillStyle = grad;
        drawCup(ctx, topX, by, hw, hh, pinch);
        ctx.fill();
        if (b > 0.15) {
          ctx.fillStyle = hue.hi;
          ctx.globalAlpha = 0.28 * b;
          drawCup(ctx, topX - hw * 0.12, by - 1, hw * 0.4, hh * 0.7, pinch);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }

      // Tapped fireflies drift off, then return to their spot
      if (!still) {
        for (const fl of scene.flee) {
          if (fl.age < 0) continue;
          fl.age += dt;
          fl.ox += fl.vx * dt;
          fl.oy += fl.vy * dt;
          fl.vx *= 0.98;
          fl.vy *= 0.98;
          if (fl.age > 7) {
            fl.ox = 0;
            fl.oy = 0;
            fl.vx = 0;
            fl.vy = 0;
            fl.age = -1;
          }
        }
      }

      // Fireflies (lighter blend, pulsing)
      if (scene.lavSprite || scene.goldSprite) {
        ctx.globalCompositeOperation = "lighter";
        for (let fi = 0; fi < scene.fireflies.length; fi++) {
          const f = scene.fireflies[fi];
          const fl = scene.flee[fi];
          const fx = f.x * w + Math.sin(t * f.sp + f.ph) * w * 0.035 * motion + fl.ox;
          const fy = f.y * h + Math.cos(t * f.sp * 0.8 + f.ph) * h * 0.025 * motion + fl.oy;
          scene.ffPos[fi] = { x: fx, y: fy };
          const fadeOut = fl.age >= 0 ? Math.max(0, 1 - fl.age / 7) : 1;
          const a = fadeOut * p.firefly * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2.1 + f.ph * 3)));
          if (a < 0.03 || !scene.goldSprite) continue;
          ctx.globalAlpha = Math.min(1, a);
          ctx.drawImage(scene.goldSprite, fx - 7, fy - 7, 14, 14);
        }
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
      }

      // Ambient petals
      if (!still && now >= scene.nextPetalAt && scene.petals.length < (low ? 14 : 30)) {
        scene.nextPetalAt = now + 1600 + Math.random() * 1400;
        scene.petals.push({
          x: Math.random() * w,
          y: -8,
          vx: 0,
          vy: 22 * (h / 500),
          life: 0,
          max: 9,
          size: 3,
          rot: Math.random() * 6.28,
          vr: 1.5,
          color: Math.random() > 0.5 ? "#E8B4CB" : "#D3C2EE",
          spark: false,
        });
      }
      if (!still) {
        scene.petals = scene.petals.filter((pt) => {
          pt.life += dt;
          if (!pt.spark) {
            pt.vy += 14 * dt * (h / 500);
          }
          pt.vx *= 0.985;
          pt.vy *= pt.spark ? 0.97 : 1;
          pt.x += (pt.vx + Math.sin(t * 1.2 + pt.rot) * 6) * dt;
          pt.y += pt.vy * dt;
          pt.rot += pt.vr * dt;
          return pt.life < pt.max && pt.y < h + 12;
        });
      }
      for (const pt of scene.petals) {
        const fade = Math.max(0, 1 - pt.life / pt.max);
        ctx.save();
        ctx.globalAlpha = fade * (pt.spark ? 1 : 0.9);
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.color;
        if (pt.spark) {
          ctx.fillRect(-pt.size, -pt.size, pt.size * 2, pt.size * 2);
        } else {
          ctx.beginPath();
          ctx.ellipse(0, 0, pt.size, pt.size * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (scene.secretPulse > 0 && !still) {
        scene.secretPulse = Math.max(0, scene.secretPulse - dt * 0.6);
      }
    };

    const loop = (now: number) => {
      scene.raf = 0;
      if (document.hidden) return;
      if (!scene.lastFrame || now - scene.lastFrame >= 1000 / fps - 2) draw(now);
      scene.raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (reducedRef.current || scene.raf || document.hidden) return;
      scene.raf = requestAnimationFrame(loop);
    };
    const onVisibility = () => {
      if (document.hidden) {
        if (scene.raf) cancelAnimationFrame(scene.raf);
        scene.raf = 0;
        scene.lastFrame = 0;
      } else {
        scene.lastFrame = 0;
        start();
      }
    };

    // Hidden discoveries: the moon, mushrooms, a hidden stone, fireflies, and the river.
    const handleDiscovery = (x: number, y: number): boolean => {
      const w = scene.w;
      const h = scene.h;
      const mx = w * 0.8;
      const my = h * 0.15;
      const mr = Math.max(14, Math.min(w, h) * 0.055);
      if (Math.hypot(x - mx, y - my) < mr * 1.6) {
        scene.moonGlow = 1;
        spawnBurst(mx, my, "#F3E6C8", reducedRef.current ? 0 : 16, true);
        sound.starChime(2);
        setNote({ key: Date.now(), text: MOON_NOTE });
        start();
        return true;
      }
      for (let mi = 0; mi < MUSHROOMS.length; mi++) {
        const m = MUSHROOMS[mi];
        const px = m.fx * w;
        const py = m.fy * h;
        if (Math.hypot(x - px, y - (py - 8 * m.s)) < 22 * m.s) {
          scene.shroomT[mi] = scene.t;
          spawnBurst(px, py - 16 * m.s, "#E8B4CB", reducedRef.current ? 0 : 8, true);
          sound.tap();
          setNote({ key: Date.now(), text: MUSHROOM_NOTE });
          start();
          return true;
        }
      }
      if (Math.hypot(x - w * 0.7, y - h * 0.57) < 16) {
        const text = HIDDEN_NOTES[scene.hiddenNext % HIDDEN_NOTES.length];
        scene.hiddenNext += 1;
        spawnBurst(w * 0.7, h * 0.57, "#F3E6C8", reducedRef.current ? 0 : 14, true);
        sound.secretUnlock();
        setNote({ key: Date.now(), text });
        start();
        return true;
      }
      for (let fi = 0; fi < scene.fireflies.length; fi++) {
        const pos = scene.ffPos[fi];
        const fl = scene.flee[fi];
        if (pos && fl.age < 0 && Math.hypot(x - pos.x, y - pos.y) < 18) {
          const dx = pos.x - x;
          const dy = pos.y - y;
          const d = Math.max(1, Math.hypot(dx, dy));
          fl.age = 0;
          fl.vx = (dx / d) * 150;
          fl.vy = (dy / d) * 150 - 40;
          sound.tap();
          start();
          return true;
        }
      }
      const ry = h * 0.6;
      const rh = h * 0.05;
      if (y > ry - 4 && y < ry + rh + 4) {
        scene.ripples.push({ x, y, t: 0 });
        sound.tap();
        start();
        return true;
      }
      return false;
    };

    // Hit-test a tap: the special flower first, then the nearest tulip head.
    const onPointer = (e: PointerEvent) => {
      // Map the pointer into scene pixels, correcting for any transform on the way.
      const rect = canvas.getBoundingClientRect();
      const kx = rect.width > 0 ? scene.w / rect.width : 1;
      const ky = rect.height > 0 ? scene.h / rect.height : 1;
      const x = (e.clientX - rect.left) * kx;
      const y = (e.clientY - rect.top) * ky;
      const lay = layout(scene.w, scene.h);
      const c = lay.card;
      if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) {
        openSecret(x, y);
        return;
      }
      let best = -1;
      let bestD = Infinity;
      lay.tulips.forEach((tu, i) => {
        const d = Math.hypot(tu.x - x, (tu.headY - 8 * tu.s) - y);
        const r = 26 * tu.s + 10;
        if (d < r && d < bestD) {
          best = i;
          bestD = d;
        }
      });
      if (best >= 0) {
        bloomTulip(best);
        return;
      }
      handleDiscovery(x, y);
    };

    const bloomTulip = (i: number) => {
      const st = scene.tulips[i];
      st.target = 1;
      st.openUntil = scene.t + 9;
      if (reducedRef.current) st.bloom = 1;
      const tu = layout(scene.w, scene.h).tulips[i];
      spawnBurst(tu.x, tu.headY, HUES[tu.hue].top, reducedRef.current ? 0 : 12, false);
      sound.flowerBloom();
      setNote({ key: Date.now(), text: GARDEN_NOTES[i] });
      if (reducedRef.current) draw(performance.now(), true);
      start();
    };

    const openSecret = (x: number, y: number) => {
      sound.secretUnlock();
      scene.secretPulse = 1;
      spawnBurst(x, y, "#F3E6C8", reducedRef.current ? 0 : 22, true);
      setSecretKey((k) => k + 1);
      setSecretOpen(true);
      if (reducedRef.current) draw(performance.now(), true);
      start();
    };

    const ro = new ResizeObserver(() => {
      resize();
      start();
    });
    actionsRef.current = {
      bloom: (i: number) => bloomTulip(i),
      secret: () => {
        const c = layout(scene.w, scene.h).card;
        openSecret(c.x + c.w / 2, c.y + c.h / 2);
      },
    };
    ro.observe(container);
    resize();
    document.addEventListener("visibilitychange", onVisibility);
    canvas.addEventListener("pointerdown", onPointer);
    start();

    return () => {
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("pointerdown", onPointer);
      if (scene.raf) cancelAnimationFrame(scene.raf);
      sceneRef.current = null;
      actionsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reduced motion: repaint once when the setting changes.
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (reduced) {
      scene.lastFrame = 0;
      if (scene.raf) cancelAnimationFrame(scene.raf);
      scene.raf = 0;
    }
  }, [reduced]);

  const pixelCells = Array.from({ length: 10 * 14 }, (_, i) => i);

  return (
    <div className="anim-app-open relative flex h-full min-h-0 flex-col overflow-hidden bg-[#090612]">
      {/* Header */}
      <header className="glass-soft relative z-20 flex shrink-0 items-center justify-between border-x-0 border-t-0 px-3 py-2.5">
        <button
          type="button"
          onClick={() => {
            sound.tap();
            onBack();
          }}
          aria-label="Back to Home Screen"
          className="flex items-center gap-1 rounded-xl px-2 py-1.5 text-[12px] font-medium text-[#D3C2EE] transition hover:bg-white/10 active:scale-95"
        >
          <ChevronLeft size={16} />
          <span>Home</span>
        </button>
        <div className="text-center">
          <h2 className="font-pixel text-[8.5px] tracking-wider text-[#FBF7FE]">MYSTERY GARDEN</h2>
          <p className="font-vt text-[14px] leading-none text-[#E8B4CB]">{phase}</p>
        </div>
        <span className="w-[62px]" aria-hidden="true" />
      </header>

      {/* Living scene */}
      <div ref={containerRef} className="relative min-h-[240px] flex-1 overflow-hidden">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="A living garden under the sky. Tap a flower to bloom it."
          className="absolute left-0 top-0 block h-full w-full touch-manipulation select-none"
        />

        {/* Keyboard and screen-reader access to the flowers */}
        <div className="sr-only">
          {TULIPS.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => actionsRef.current?.bloom(i)}
            >
              Bloom flower {i + 1}
            </button>
          ))}
          <button
            type="button"
            onClick={() => actionsRef.current?.secret()}
          >
            Open the special flower’s secret message
          </button>
        </div>

        {/* Secret message: pixel reveal, glowing text, sparkles from the scene */}
        {secretOpen && (
          <div
            key={secretKey}
            role="dialog"
            aria-modal="true"
            aria-label="Secret message"
            className="anim-fade-soft absolute inset-x-3 bottom-3 z-30 overflow-hidden rounded-3xl border border-[#E8B4CB]/55 bg-gradient-to-br from-[#2B1B4A]/95 via-[#21153B]/95 to-[#1A2142]/95 p-4 shadow-[0_18px_44px_rgba(4,2,12,0.7)] backdrop-blur-lg"
          >
            {!reducedRef.current && (
              <div className="pointer-events-none absolute inset-0 grid" style={{ gridTemplateColumns: "repeat(10, 1fr)", gridTemplateRows: "repeat(14, 1fr)" }} aria-hidden="true">
                {pixelCells.map((i) => (
                  <span
                    key={i}
                    className="anim-pixel-dissolve bg-[#1B1231]"
                    style={{ animationDelay: `${(((i * 37) % 97) / 97) * 0.9}s` }}
                  />
                ))}
              </div>
            )}
            <div className="mb-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-pixel text-[7px] tracking-widest text-[#F3E6C8]">
                <PixelStar size={11} color="#F3E6C8" />
                SECRET MESSAGE
              </span>
              <div className="flex items-center gap-2">
                <PixelHeart size={13} color="#E8B4CB" />
                <button
                  type="button"
                  onClick={() => setSecretOpen(false)}
                  aria-label="Close secret message"
                  className="grid h-7 w-7 place-items-center rounded-full bg-white/10 text-[#FBF7FE] transition active:scale-90"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
            <p className="anim-glow-text font-hand text-[20px] leading-[1.35] text-[#FFF8FD]">{MYSTERY_SECRET_MESSAGE}</p>
          </div>
        )}
      </div>

      {/* Note from the garden (default: the main message; tulips replace it) */}
      <section
        aria-live="polite"
        aria-label="Message from the garden"
        className="relative z-10 flex h-[152px] shrink-0 flex-col border-t border-[#D3C2EE]/15 bg-[#120B20]/90 px-4 pb-[max(10px,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md"
      >
        <div className="mb-1.5 flex items-center gap-1.5 text-[#E8B4CB]/80">
          <Sparkles size={12} />
          <span className="font-vt text-[15px] leading-none">{note.key === 0 ? "a note for you" : "a note from the garden"}</span>
        </div>
        <p key={note.key} className="anim-fade-soft min-h-0 flex-1 overflow-y-auto font-hand text-[18px] leading-[1.36] text-[#F7F1FA]">
          “{note.text}”
        </p>
      </section>
    </div>
  );
}
