import { PixelTulip } from "./PixelArt";

/* Fixed star positions (percent x, percent y, size in px) so the sky never shuffles. */
const STARS: Array<[number, number, number]> = [
  [8, 6, 3], [18, 14, 4], [30, 5, 3], [44, 11, 3], [58, 7, 4],
  [71, 15, 3], [84, 6, 3], [92, 18, 4], [12, 26, 3], [26, 20, 3],
  [66, 24, 3], [78, 28, 4], [38, 18, 3], [50, 28, 3], [88, 34, 3],
  [5, 38, 3], [95, 42, 4], [22, 34, 3], [55, 36, 3], [73, 40, 3],
];

const CLOUDS: Array<[number, number, number]> = [
  [6, 30, 120], [30, 36, 150], [58, 31, 110], [76, 38, 140], [14, 46, 130], [44, 48, 160], [68, 50, 120],
];

const TULIP_COLORS = ["#B79ED6", "#9981B8", "#C6B3D8", "#E8B4C8", "#B79ED6", "#9981B8", "#C6B3D8"];

/** Dreamy pixel twilight behind the Lock and Home screens. Purely decorative. */
export function Wallpaper({ dimmed = false }: { dimmed?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{
        background:
          "linear-gradient(180deg,#191228 0%,#33255B 36%,#5C4890 58%,#8FA3C7 76%,#9981B8 80%,#6E7F63 80.3%,#55664E 100%)",
      }}
    >
      {STARS.map(([x, y, s], i) => (
        <span
          key={`star-${i}`}
          className="anim-twinkle absolute rounded-[1px]"
          style={{
            left: `${x}%`,
            top: `${y}%`,
            width: s,
            height: s,
            background: i % 5 === 0 ? "#E8B4C8" : "#F3EAF0",
            boxShadow: "0 0 6px #E7DCEC",
            animationDelay: `${(i % 7) * 0.35}s`,
          }}
        />
      ))}

      {/* moonlight: a soft halo that breathes, behind the crescent */}
      <span
        aria-hidden="true"
        className="wp-moonlight absolute right-[9%] top-[3%] h-[72px] w-[72px] rounded-full"
        style={{ background: "radial-gradient(circle, rgba(246,238,220,0.35) 0%, rgba(246,238,220,0) 70%)" }}
      />
      {/* crescent moon */}
      <span
        className="absolute right-[13%] top-[7%] h-11 w-11 rounded-full bg-[#F6EEDC]"
        style={{ boxShadow: "0 0 24px rgba(246,238,220,0.75)" }}
      />
      <span className="absolute right-[11%] top-[6%] h-11 w-11 rounded-full bg-[#33255B]" />

      {/* two layers of clouds: each drifts at its own slow pace, so they do not move in step */}
      {CLOUDS.map(([x, y, w], i) => (
        <span
          key={`cloud-${i}`}
          className="wp-drift absolute rounded-[40%] bg-[#C6B3D8]/85"
          style={{
            left: `${x}%`,
            top: `${y}%`,
            width: w,
            height: w * 0.34,
            animationDuration: `${38 + i * 7}s`,
            animationDelay: `${-i * 4}s`,
            opacity: i % 2 === 0 ? 0.4 : 0.26,
          }}
        />
      ))}

      {/* one shooting star, rarely: it crosses once every 18 seconds, then waits */}
      <span
        aria-hidden="true"
        className="wp-shooting absolute left-[12%] top-[12%] h-[1.5px] w-[54px] rounded-full"
        style={{ background: "linear-gradient(90deg, rgba(243,234,240,0), #F3EAF0)", transform: "rotate(22deg)" }}
      />

      {/* hills */}
      <div
        className="absolute inset-x-0 bottom-0 h-[16%] bg-[#46543E]/70"
        style={{
          clipPath:
            "polygon(0 38%,18% 18%,38% 34%,58% 12%,78% 30%,100% 16%,100% 100%,0 100%)",
        }}
      />

      {/* row of tiny swaying tulips */}
      <div className="absolute inset-x-0 bottom-[7%] flex items-end justify-between px-1">
        {TULIP_COLORS.map((c, i) => (
          <span
            key={`tulip-${i}`}
            className="anim-sway"
            style={{ animationDelay: `${i * 0.27}s`, marginBottom: (i % 3) * 3 }}
          >
            <PixelTulip size={15 + (i % 3) * 3} petal={c} highlight="#F3EAF0" />
          </span>
        ))}
      </div>

      {dimmed && <div className="absolute inset-0 bg-[#0B0814]/35" />}
    </div>
  );
}
