import { PixelShape } from "./pixelArt";

export type Weather = "petals" | "fireflies" | "meteors";

/*
 * Weather in the scenes. Each kind is a few pixel shapes moved by CSS (transform and opacity only).
 * With reduced motion they are not drawn at all, so the scene stays still.
 */
export function Weather({ kind, reduced }: { kind: Weather; reduced: boolean }) {
  if (reduced) return null;
  if (kind === "petals") {
    return (
      <>
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className="uni-petal absolute h-2 w-2 bg-[#F4B6C8]/85 uni-fall" style={{ left: `${8 + i * 15}%`, top: "-6%", animationDelay: `${i * 1.3}s`, animationDuration: `${8 + (i % 3)}s` }} />
        ))}
      </>
    );
  }
  if (kind === "fireflies") {
    return (
      <>
        {FIREFLY_SPOTS.map((f, i) => (
          <span key={i} className="uni-firefly absolute h-1.5 w-1.5 bg-[#F3E6C8]" style={{ left: `${f.x}%`, top: `${f.y}%`, animationDelay: `${f.d}s`, animationDuration: `${f.t}s` }} />
        ))}
      </>
    );
  }
  return (
    <PixelShape
      rows={METEOR_ROWS}
      palette={METEOR_PALETTE}
      className="uni-meteor absolute"
      style={{ left: "70%", top: "8%", width: 46, height: 10 }}
    />
  );
}

const FIREFLY_SPOTS = [
  { x: 14, y: 52, d: 0, t: 5 }, { x: 30, y: 66, d: 1.1, t: 6 }, { x: 62, y: 58, d: 2.3, t: 5.5 },
  { x: 80, y: 46, d: 0.6, t: 6.5 }, { x: 40, y: 40, d: 3.1, t: 5 }, { x: 88, y: 70, d: 1.8, t: 7 },
];

/** A short streak with a bright head: one meteor, moved across the sky. */
const METEOR_ROWS = [
  "......LLLLW",
  ".....LLLLLW",
  "....LLLLLLW",
];
const METEOR_PALETTE = { W: "#FFF8EC", L: "#C9A8F0" };
