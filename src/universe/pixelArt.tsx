import { useMemo, type CSSProperties } from "react";

/*
 * Pixel art for Our Little Universe. Every shape is a small grid of characters,
 * drawn as crisp squares. Shapes that fill a box (hills, rocks, clouds) are
 * stretched to that box, so the grid keeps its pixel edges at any size.
 */

interface PixelShapeProps {
  rows: string[];
  palette: Record<string, string>;
  className?: string;
  style?: CSSProperties;
  label?: string;
}

export function PixelShape({ rows, palette, className, style, label }: PixelShapeProps) {
  const width = Math.max(...rows.map((r) => r.length));
  const height = rows.length;
  // One path per colour, not one element per pixel. Each pixel is still a square, but a sprite
  // costs a few DOM nodes instead of one per cell.
  const paths = useMemo(() => {
    const byColor = new Map<string, string>();
    rows.forEach((row, y) => {
      row.split("").forEach((ch, x) => {
        const fill = palette[ch];
        if (!fill) return;
        byColor.set(fill, `${byColor.get(fill) ?? ""}M${x} ${y}h1v1h-1z`);
      });
    });
    return [...byColor].map(([fill, d]) => <path key={fill} d={d} fill={fill} />);
  }, [rows, palette]);
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      className={className}
      style={{ display: "block", ...style }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {paths}
    </svg>
  );
}

/** The character: a small plus of light with a bright core. */
export const PLAYER_ROWS = [
  "...L...",
  "..LLL..",
  "LLLWLLL",
  "LLWWWLL",
  "LLLWLLL",
  "..LLL..",
  "...L...",
];
export const PLAYER_PALETTE = { W: "#FFF8EC", L: "#F3E6C8" };

/** A glowing thing you can look at. Unfound ones are violet, found ones are warm. */
export const LANTERN_ROWS = [
  ".LLL.",
  "LLVLL",
  "LVVVL",
  "LLVLL",
  ".LLL.",
];
export const LANTERN_PALETTE_NEW = { L: "#8A64B8", V: "#C9A8F0" };
export const LANTERN_PALETTE_FOUND = { L: "#D9B982", V: "#FFF8EC" };

/** A star in the Observatory: four points around a bright centre. */
export const STAR_ROWS = [
  "..L..",
  ".LWL.",
  "LWWWL",
  ".LWL.",
  "..L..",
];
export const STAR_PALETTE_NEW = { L: "#8A64B8", W: "#C9A8F0" };
export const STAR_PALETTE_FOUND = { L: "#F3E6C8", W: "#FFF8EC" };

/** Clouds are drawn in colours already blended onto the dark sky, so they need no transparency. */
export const CLOUD_ROWS = [
  "....XXXXXX....",
  "..XXXXXXXXXX..",
  ".XXXXXXXXXXXX.",
  "XXXXXXXXXXXXXX",
  "XXXXXXXXXXXXXX",
];
export const CLOUD_PALETTE = { X: "#3E2F5A" };

/** Hills, domes, and rocks are built from one generator, so they all share the same pixel size. */
const BLOCK_W = 16;
const BLOCK_H = 10;

export type BlockKind = "hill" | "rock" | "dome";
const blockCache: Partial<Record<BlockKind, string[]>> = {};

export function blockRows(kind: BlockKind): string[] {
  const cached = blockCache[kind];
  if (cached) return cached;
  const cx = (BLOCK_W - 1) / 2;
  const inside = (x: number, y: number) => {
    if (kind === "rock") {
      // A rounded box: the corners are cut.
      const cornerX = x < 2 || x > BLOCK_W - 3;
      const cornerY = y < 2;
      return !(cornerX && cornerY);
    }
    // A hill is a half-ellipse sitting on the bottom row. A dome is taller and narrower.
    const rx = kind === "dome" ? cx * 0.8 : cx + 0.5;
    const ry = kind === "dome" ? BLOCK_H : BLOCK_H * 0.95;
    const dx = (x - cx) / rx;
    const dy = (y - (BLOCK_H - 1)) / ry;
    return dx * dx + dy * dy <= 1;
  };
  const rows: string[] = [];
  for (let y = 0; y < BLOCK_H; y++) {
    let row = "";
    for (let x = 0; x < BLOCK_W; x++) {
      if (!inside(x, y)) {
        row += ".";
        continue;
      }
      const above = y === 0 || !inside(x, y - 1);
      const shade = x > cx + 2 && y > 3;
      row += above ? "H" : shade ? "D" : "B";
    }
    rows.push(row);
  }
  blockCache[kind] = rows;
  return rows;
}

export const BLOCK_PALETTE = { H: "#8A64B8", B: "#4B2E7A", D: "#2B1B4A" };

/** A round pixel disc, used for the sun and the moon. */
export function discRows(radius: number): string[] {
  const size = radius * 2 + 1;
  const rows: string[] = [];
  for (let y = 0; y < size; y++) {
    let row = "";
    for (let x = 0; x < size; x++) row += Math.hypot(x - radius, y - radius) > radius + 0.2 ? "." : "C";
    rows.push(row);
  }
  return rows;
}

/** An open book seen from the front: two pages, a spine, and a cover edge. */
export const BOOK_ROWS = [
  "CCCCCCCCCCCCCCCCC",
  "CPPPPPPPCQQQQQQQC",
  "CPPPPPPPCQQQQQQQC",
  "CPPPPPPPCQQQQQQQC",
  "CPPPPPPPCQQQQQQQC",
  "CPPPPPPPCQQQQQQQC",
  "CPPPPPPPCQQQQQQQC",
  "CCCCCCCCCCCCCCCCC",
];
export const BOOK_PALETTE = { C: "#8A64B8", P: "#F3E6C8", Q: "#FFF8EC" };
