import type { ReactElement } from "react";
import type { TrackDefinition } from "../types";

/*
 * Tiny hand-drawn pixel sprites. Each sprite is a grid of characters;
 * every character that appears in `palette` becomes one crisp square.
 */

interface PixelSpriteProps {
  rows: string[];
  palette: Record<string, string>;
  /** Length of the longest side in CSS pixels. */
  size?: number;
  className?: string;
  label?: string;
}

export function PixelSprite({ rows, palette, size = 24, className, label }: PixelSpriteProps) {
  const width = Math.max(...rows.map((r) => r.length));
  const height = rows.length;
  const scale = size / Math.max(width, height);
  const cells: ReactElement[] = [];

  rows.forEach((row, y) => {
    row.split("").forEach((ch, x) => {
      const fill = palette[ch];
      if (fill) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill} />);
    });
  });

  return (
    <svg
      width={width * scale}
      height={height * scale}
      viewBox={`0 0 ${width} ${height}`}
      shapeRendering="crispEdges"
      className={className}
      style={{ display: "block", flex: "0 0 auto" }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {cells}
    </svg>
  );
}

/* ---------- small decorations ---------- */

const STAR_ROWS = [
  "....c....",
  "....c....",
  "..c.c.c..",
  "....c....",
  "ccccwcccc",
  "....c....",
  "..c.c.c..",
  "....c....",
  "....c....",
];

export function PixelStar({
  size = 14,
  color = "#D9C69C",
  className,
}: {
  size?: number;
  color?: string;
  className?: string;
}) {
  return <PixelSprite rows={STAR_ROWS} palette={{ c: color, w: "#FFFDF4" }} size={size} className={className} />;
}

const HEART_ROWS = [
  ".cc...cc.",
  "ccccccccc",
  "ccccccccc",
  "ccccccccc",
  ".ccccccc.",
  "..ccccc..",
  "...ccc...",
  "....c....",
];

export function PixelHeart({ size = 12, color = "#E8B4CB" }: { size?: number; color?: string }) {
  return <PixelSprite rows={HEART_ROWS} palette={{ c: color }} size={size} />;
}

const TULIP_ROWS = [
  "pp.....pp",
  "ppp...ppp",
  "ppppppppp",
  "pppphpppp",
  "ppppppppp",
  ".ppppppp.",
  "..ppppp..",
  "...ppp...",
  "....s....",
  "..lls.ll.",
  "....s....",
  "....s....",
];

export function PixelTulip({
  size = 18,
  petal = "#C6B3D8",
  highlight = "#F2C6DC",
  className,
}: {
  size?: number;
  petal?: string;
  highlight?: string;
  className?: string;
}) {
  return (
    <PixelSprite
      rows={TULIP_ROWS}
      palette={{ p: petal, h: highlight, s: "#879477", l: "#9AAE83" }}
      size={size}
      className={className}
    />
  );
}

/* ---------- app icons ---------- */

const K = "#30263F";

const CAMERA_ROWS = [
  "....kkkk....",
  "...kYYYYk...",
  "..kkkkkkkk..",
  ".kBBBBBBBBk.",
  "kBBkkkkkkBBk",
  "kBBkWWWWkBBk",
  "kBBkWDDWkBBk",
  "kBBkWWWWkBBk",
  "kBBkkkkkkBBk",
  ".kBBBBBBBBk.",
  "..kkkkkkkk..",
];

export function PixelMemoriesIcon({ size = 44 }: { size?: number }) {
  return (
    <PixelSprite
      rows={CAMERA_ROWS}
      palette={{ k: K, B: "#9981B8", W: "#F3EAF0", D: "#57416F", Y: "#D9C69C" }}
      size={size}
    />
  );
}

const ENVELOPE_ROWS = [
  "kkkkkkkkkkkk",
  "kWWWWWWWWWWk",
  "kWkWWWWWWkWk",
  "kWWkWWWWkWWk",
  "kWWWkWWkWWWk",
  "kWWWWkkWWWWk",
  "kWWWWWWWWWWk",
  "kkkkkkkkkkkk",
];

export function PixelLettersIcon({ size = 44 }: { size?: number }) {
  return (
    <PixelSprite
      rows={ENVELOPE_ROWS}
      palette={{ k: K, W: "#F6EEDC", r: "#C98AA6" }}
      size={size}
    />
  );
}

const CASSETTE_ROWS = [
  ".kkkkkkkkkk.",
  "kLLLLLLLLLLk",
  "kLkkkkkkkkLk",
  "kLkWWkkWWkLk",
  "kLkWkDDkWkLk",
  "kLkkkkkkkkLk",
  "kLLLLLLLLLLk",
  "kLk.k..k.kLk",
  ".kkkkkkkkkk.",
  ".....YY.....",
];

export function PixelMusicIcon({ size = 40 }: { size?: number }) {
  return (
    <PixelSprite
      rows={CASSETTE_ROWS}
      palette={{ k: K, L: "#C6B3D8", W: "#F3EAF0", D: "#57416F", Y: "#D9C69C" }}
      size={size}
    />
  );
}

/* ---------- album artwork (placeholder, used until you add your own) ---------- */

const ART_THEMES: Record<
  TrackDefinition["artStyle"],
  { from: string; to: string; ground: string; accent: string }
> = {
  buko: { from: "#3D2A5E", to: "#8A6BAE", ground: "#2A1B42", accent: "#F3E6C8" },
  "about-you": { from: "#1E2642", to: "#7289B8", ground: "#151B30", accent: "#E7DCEC" },
  palagi: { from: "#46254A", to: "#C98AA6", ground: "#2E1733", accent: "#F6D9A8" },
};

/** Filled pixel circle, one <rect> per cell. */
function pixelCircle(cx: number, cy: number, r: number, fill: string, key: string): ReactElement[] {
  const out: ReactElement[] = [];
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + r) {
        out.push(<rect key={`${key}-${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill} />);
      }
    }
  }
  return out;
}

function sceneFor(variant: TrackDefinition["artStyle"], accent: string, ground: string): ReactElement[] {
  const parts: ReactElement[] = [];
  if (variant === "buko") {
    parts.push(...pixelCircle(23, 9, 4, accent, "moon"));
    [
      [5, 5],
      [11, 3],
      [8, 12],
      [16, 7],
      [3, 14],
    ].forEach(([x, y], i) =>
      parts.push(<rect key={`s${i}`} x={x} y={y} width={1} height={1} fill="#F3EAF0" />)
    );
    // Little tulips standing on a dusk hill
    const tulipAt = (x: number, y: number, key: string) => (
      <g key={key} transform={`translate(${x} ${y})`}>
        {TULIP_ROWS.flatMap((row, ry) =>
          row.split("").map((ch, rx) => {
            const map: Record<string, string> = { p: "#E8B4C8", h: "#F2C6DC", s: "#879477", l: "#9AAE83" };
            return map[ch] ? (
              <rect key={`${rx}-${ry}`} x={rx} y={ry} width={1} height={1} fill={map[ch]} />
            ) : null;
          })
        )}
      </g>
    );
    parts.push(
      <rect key="hill" x={0} y={23} width={32} height={9} fill={ground} />,
      tulipAt(4, 14, "t1"),
      tulipAt(14, 16, "t2"),
      tulipAt(23, 13, "t3")
    );
  } else if (variant === "about-you") {
    // Night sky with a soft static wave
    for (let x = 0; x < 32; x++) {
      const y = 18 + Math.round(2 * Math.sin(x / 3));
      parts.push(<rect key={`w${x}`} x={x} y={y} width={1} height={14} fill={ground} />);
    }
    parts.push(...pixelCircle(8, 8, 2, accent, "orb"));
    [
      [18, 4],
      [26, 9],
      [4, 22],
      [28, 3],
      [14, 11],
    ].forEach(([x, y], i) =>
      parts.push(<rect key={`st${i}`} x={x} y={y} width={1} height={1} fill="#F3EAF0" />)
    );
  } else {
    // Sunrise over three hills
    parts.push(...pixelCircle(16, 15, 6, accent, "sun"));
    for (let x = 0; x < 32; x++) {
      const y1 = 22 + Math.round(2 * Math.sin(x / 4));
      const y2 = 25 + Math.round(2 * Math.cos(x / 5));
      parts.push(<rect key={`h1${x}`} x={x} y={y1} width={1} height={12} fill="#5C2F5E" />);
      parts.push(<rect key={`h2${x}`} x={x} y={y2} width={1} height={8} fill={ground} />);
    }
  }
  return parts;
}

export function AlbumArtPlaceholder({
  variant,
  isPlaying,
}: {
  variant: TrackDefinition["artStyle"];
  isPlaying: boolean;
}) {
  const theme = ART_THEMES[variant];
  return (
    <div
      role="img"
      aria-label="Album cover, pixel art"
      className="relative h-full w-full overflow-hidden"
      style={{ background: `linear-gradient(180deg, ${theme.from} 0%, ${theme.to} 100%)` }}
    >
      <svg
        viewBox="0 0 32 32"
        preserveAspectRatio="xMidYMid slice"
        shapeRendering="crispEdges"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        {sceneFor(variant, theme.accent, theme.ground)}
      </svg>
      {isPlaying && (
        <span className="anim-twinkle pointer-events-none absolute left-2 top-2">
          <PixelStar size={10} color={theme.accent} />
        </span>
      )}
    </div>
  );
}

/** Pixel calendar with a rose header and a heart on one day. */
export function PixelCalendarIcon({ size = 44 }: { size?: number }) {
  return (
    <PixelSprite
      size={size}
      label="Calendar"
      palette={{ F: "#D3C2EE", H: "#E8B4CB", W: "#FBF7FE", G: "#5D418A", R: "#E8B4CB" }}
      rows={[
        ".FFFFFFFFFFFF.",
        "FHHHHHHHHHHHHF",
        "FHHHHHHHHHHHHF",
        "FFFFFFFFFFFFFF",
        "FWWWWWWWWWWWWF",
        "FWGWWWGWWWGWWF",
        "FWWWWWWWWWWWWF",
        "FWWWWWWRWWWWWF",
        "FWGWWWGWWWGWWF",
        "FWWWWWWWWWWWWF",
        "FWWWWWWWWWWWWF",
        "FWWWWWWWWWWWWF",
        "FFFFFFFFFFFFFF",
        ".FFFFFFFFFFFF.",
      ]}
    />
  );
}

/** Pixel play button in YouTube red for the YouTube tile. */
export function PixelYouTubeIcon({ size = 42 }: { size?: number }) {
  return (
    <PixelSprite
      size={size}
      label="YouTube"
      palette={{ R: "#E62117", W: "#FFFFFF" }}
      rows={[
        "................",
        ".RRRRRRRRRRRRRR.",
        "RRRRRRRRRRRRRRRR",
        "RRRRRRRRRRRRRRRR",
        "RRRRRRWRRRRRRRRR",
        "RRRRRRWWWRRRRRRR",
        "RRRRRRWWWWWRRRRR",
        "RRRRRRWWWWWRRRRR",
        "RRRRRRWWWRRRRRRR",
        "RRRRRRWRRRRRRRRR",
        "RRRRRRRRRRRRRRRR",
        ".RRRRRRRRRRRRRR.",
        "................",
      ]}
    />
  );
}

/** Pixel camera body with a lens and a flash. */
export function PixelCameraIcon({ size = 42 }: { size?: number }) {
  return (
    <PixelSprite
      size={size}
      label="Camera"
      palette={{ B: "#5D418A", L: "#A992D2", G: "#D3C2EE", W: "#FBF7FE", Y: "#F3E6C8", K: "#24153B" }}
      rows={[
        "....YY..........",
        "..BBBBBBBBBBBB..",
        ".BBBBBBBBBBBBBB.",
        "BBBBBBBBBBBBBBBB",
        "BBLLLLBBBBLLLLBB",
        "BBLKKLBBBBLKKLBB",
        "BBLLLLBBBBLLLLBB",
        "BBBBBBBBBBBBBBBB",
        "BBBBBBLLLLBBBBBB",
        "BBBBBLGGGGLBBBBB",
        "BBBBBLGWWGLBBBBB",
        "BBBBBLGGGGLBBBBB",
        "BBBBBBLLLLBBBBBB",
        "BBBBBBBBBBBBBBBB",
      ]}
    />
  );
}

/** Arcade cabinet with a screen, joystick, and buttons. */
export function PixelArcadeIcon({ size = 42 }: { size?: number }) {
  return (
    <PixelSprite
      size={size}
      label="Arcade"
      palette={{ B: "#5D418A", L: "#A992D2", S: "#7FD1C7", K: "#24153B", R: "#E8B4CB", Y: "#F3E6C8" }}
      rows={[
        "...BBBBBBBBBBBB...",
        "..BBBBBBBBBBBBBB..",
        "..BLLLLLLLLLLLLB..",
        "..BLSSSSSSSSSSLB..",
        "..BLSSSSSSSSSSLB..",
        "..BLSSSSSSSSSSLB..",
        "..BLSSSSSSSSSSLB..",
        "..BLLLLLLLLLLLLB..",
        "..BBBBBBBBBBBBBB..",
        "..BBBBBBBBBBBBBB..",
        "..BBKKBBBBBBRRBB..",
        "..BBKKBBBBBBYYBB..",
        "..BBBBBBBBBBBBBB..",
        "..BBBBBBBBBBBBBB..",
      ]}
    />
  );
}

const DOCUMENT_ROWS = [
  "kkkkkkkkkk..",
  "kWWWWWWWWkk.",
  "kWLLLLLLWWk.",
  "kWWWWWWWWWk.",
  "kWLLLLLLLWk.",
  "kWWWWWWWWWk.",
  "kWLLLLLWWWk.",
  "kWWWWWWWWWk.",
  "kWLLLLLLLWk.",
  "kWWWWWWWWWk.",
  "kkkkkkkkkkk.",
];

export function PixelDocumentsIcon({ size = 42 }: { size?: number }) {
  return <PixelSprite rows={DOCUMENT_ROWS} palette={{ k: "#24153B", W: "#F6EEDC", L: "#C98AA6" }} size={size} />;
}

const BUBBLE_ROWS = [
  "..kkkkkkkkkkkk..",
  ".kWWWWWWWWWWWWk.",
  "kWWWWWWWWWWWWWWk",
  "kWWWWWWWWWWWWWWk",
  "kWWWDDWDDWDDWWWk",
  "kWWWDDWDDWDDWWWk",
  "kWWWWWWWWWWWWWWk",
  "kWWWWWWWWWWWWWWk",
  ".kWWWWWWWWWWWWk.",
  "..kkkkkkkkkkkk..",
  "..kk............",
];

/** Speech bubble with three typing dots (Messages). */
export function PixelMessagesIcon({ size = 42 }: { size?: number }) {
  return (
    <PixelSprite
      rows={BUBBLE_ROWS}
      palette={{ k: K, W: "#F3EAF0", D: "#24153B" }}
      size={size}
      label="Messages"
    />
  );
}

const SLIDER_ROWS = [
  "................",
  "................",
  "....YYY.........",
  "..BBYYYBBBBBBB..",
  "..BBYYYBBBBBBB..",
  "....YYY.........",
  ".........YYY....",
  "..BBBBBBBYYYBB..",
  "..BBBBBBBYYYBB..",
  ".........YYY....",
  ".....YYY........",
  "..BBBYYYBBBBBB..",
  "..BBBYYYBBBBBB..",
  ".....YYY........",
];

/** Three slider bars with knobs (Settings). */
export function PixelSettingsIcon({ size = 42 }: { size?: number }) {
  return (
    <PixelSprite
      rows={SLIDER_ROWS}
      palette={{ B: "#A992D2", Y: "#F3E6C8" }}
      size={size}
      label="Settings"
    />
  );
}

const CALCULATOR_ROWS = [
  "................",
  "...kkkkkkkkkk...",
  "..kBkkkkkkkkBk..",
  "..kBSSSSSSSSBk..",
  "..kBSSSSSSSSBk..",
  "..kBSSSSSSSSBk..",
  "..kBkkkkkkkkBk..",
  "..kBBBBBBBBBBk..",
  "..kBWWBWWBYYBk..",
  "..kBBBBBBBBBBk..",
  "..kBWWBWWBYYBk..",
  "..kBBBBBBBBBBk..",
  "..kBWWBWWBYYBk..",
  "..kBBBBBBBBBBk..",
  "...kkkkkkkkkk...",
  "................",
];

/** Pocket calculator with an LCD screen and a keypad (Calculator). */
export function PixelCalculatorIcon({ size = 42 }: { size?: number }) {
  return (
    <PixelSprite
      rows={CALCULATOR_ROWS}
      palette={{ k: K, B: "#8C64AE", S: "#CFEDE6", W: "#F3EAF0", Y: "#E8B4CB" }}
      size={size}
      label="Calculator"
    />
  );
}

const CLOCK_ROWS = [
  ".......kk.......",
  "....kkkkkkkk....",
  "...kkWWkWWWkk...",
  "..kkWWWkWWWWkk..",
  ".kkWWWWWDWWWWkk.",
  ".kWWWWWWWWWWWWk.",
  ".kWWWWWWDWWWWWk.",
  "kkkkWWWWWWWWkkkk",
  "kkWWWWWWDWDWWWkk",
  ".kWWWWWWWWWWWWk.",
  ".kWWWWWWWWWWWWk.",
  ".kkWWWWWWWWWWkk.",
  "..kkWWWkWWWWkk..",
  "...kkWWkWWWkk...",
  "....kkkkkkkk....",
  ".......kk.......",
];

/** Round clock face with hands (Clock). */
export function PixelClockIcon({ size = 42 }: { size?: number }) {
  return (
    <PixelSprite
      rows={CLOCK_ROWS}
      palette={{ k: K, W: "#FFFDF4", D: "#8C64AE" }}
      size={size}
      label="Clock"
    />
  );
}

const NOTES_ROWS = [
  "................",
  "...kkkkkkkkkk...",
  "...kWWWWWWWWk...",
  "...kWBBBBBBWk...",
  "...kWWWWWWWWk...",
  "...kWBBBBBBWk...",
  "...kWWWWWWWWk...",
  "...kWBBBBYYWk...",
  "...kWWWWWWWWk...",
  "...kWBBBBBBWk...",
  "...kWWWWWWWWk...",
  "...kWBBBYYYWk...",
  "...kWWWWWWWWk...",
  "...kWBBBBBBWk...",
  "...kkkkkkkkkk...",
  "................",
];

export function PixelNotesIcon({ size = 42 }: { size?: number }) {
  return (
    <PixelSprite
      rows={NOTES_ROWS}
      palette={{ k: K, W: "#FFFDF4", B: "#B9A4D8", Y: "#E8B4CB" }}
      size={size}
      label="Notes"
    />
  );
}

const CIRCLE_ROWS = [
  "................",
  "....kkkkkkkk....",
  "...kRRRRRRRRk...",
  "..kRWWRRRRRRRk..",
  "..kRWRRRRRRRRk..",
  "..kRRRRRRRRRRk..",
  "..kRRRkkkkRRRk..",
  "..kRRkWWWWkRRk..",
  "..kRRkWWWWkRRk..",
  "..kRRkWWWWkRRk..",
  "..kRRRkkkkRRRk..",
  "...kRRRRRRRRk...",
  "....kkkkkkkk....",
  "................",
  "................",
  "................",
];

export function PixelCircleIcon({ size = 42 }: { size?: number }) {
  return (
    <PixelSprite
      rows={CIRCLE_ROWS}
      palette={{ k: K, R: "#D9708F", W: "#FFF3E4" }}
      size={size}
      label="Our Circle"
    />
  );
}

const PIXELGRAM_ROWS = [
  "................",
  ".KKKKKKKKKKKKKK.",
  ".KPPPPPWWQQQQQK.",
  ".KPPPPPWWQQQQQK.",
  ".KPPPPPWWQQQQQK.",
  ".KPPPPPWWQQQQQK.",
  ".KPPPPPWWQQQQQK.",
  ".KWWWWWWWWWWWWK.",
  ".KWWWWWWWWWWWWK.",
  ".KLLLLLWWRRRRRK.",
  ".KLLLLLWWRRRRRK.",
  ".KLLLLLWWRRRRRK.",
  ".KLLLLLWWRRRRRK.",
  ".KLLLLLWWRRRRRK.",
  ".KKKKKKKKKKKKKK.",
  "................",
];

export function PixelPixelgramIcon({ size = 42 }: { size?: number }) {
  return (
    <PixelSprite
      rows={PIXELGRAM_ROWS}
      palette={{ K: "#2B2236", P: "#6B4E9E", Q: "#D9708F", L: "#A99AD0", R: "#9FD3C7", W: "#F3EEF8" }}
      size={size}
      label="Pixelgram"
    />
  );
}

const BIRD_ROWS = [
  ".......KK.......",
  "......KGGK......",
  "....KKGGGGKK....",
  "...KGGGGGGGKK...",
  "..KGGGGGGGGGGK..",
  "..KGGGGGGGGGGKK.",
  ".KGGGGGGWGGGGGK.",
  ".KGGGGGGEGGGGOOK",
  "..KGGGGGGGGGGOK.",
  "...KGGGGGGGGK...",
  "....KGGGGGGK....",
  ".....KKKKKK.....",
  "..KK........KK..",
  "................",
  "................",
  "................",
];

export function PixelBirdIcon({ size = 42 }: { size?: number }) {
  return (
    <PixelSprite
      rows={BIRD_ROWS}
      palette={{ K: "#2B3A2B", G: "#7FB89A", W: "#FFFFFF", E: "#1F2A1F", O: "#E8B04B" }}
      size={size}
      label="Little Bird"
    />
  );
}

const UNIVERSE_ROWS = [
  ".............W..",
  "............WW..",
  "......KKKK....W.",
  "....KKKLLKKK....",
  "...KKLLLLBBKK...",
  "...KLLLLBBBBK...",
  "..KKLLLBBBBDKKG.",
  "..KLLLBBBBDDDK..",
  "..KLLBBBBDDDDK..",
  ".GKKBBBBDDDDKKG.",
  "...KBGGGGGGDK...",
  "...KKBDDDDDKK...",
  "....KKKDDKKK....",
  "......KKKK......",
  "................",
  "................",
];

export function PixelUniverseIcon({ size = 42 }: { size?: number }) {
  return (
    <PixelSprite
      rows={UNIVERSE_ROWS}
      palette={{ K: "#2B2236", L: "#D9C4F2", B: "#8A64B8", D: "#4B2E7A", G: "#F3E6C8", W: "#FFF8EC" }}
      size={size}
      label="Our Little Universe"
    />
  );
}
