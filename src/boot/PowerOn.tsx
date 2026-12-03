import { useEffect, useRef, useState } from "react";
import { sound } from "../sound";
import { prefersReducedMotion } from "../motion";
import { useNow } from "../hooks/useNow";
import { PixelStar, PixelTulip } from "../components/PixelArt";

/** A real piece of start-up work. The progress bar advances only when these finish. */
export interface BootTask {
  label: string;
  run: () => Promise<unknown>;
}

type Scene = "black" | "glow" | "logo" | "boot" | "welcome";

const T_GLOW = 900;
const T_LOGO = 2000;
const T_BOOT = 3300;
/** The boot bar never finishes faster than this, so the sequence still reads as a sequence. */
const MIN_BOOT_MS = 1700;
const WELCOME_MS = 2100;

interface PowerOnProps {
  greeting: string;
  soundOn: boolean;
  tasks: BootTask[];
  onDone: () => void;
}

/**
 * Cinematic power-on: black screen, power glow, logo with pixel particles, real start-up tasks,
 * welcome card. Shown on load and on Restart. Never shown when switching apps.
 */
export function PowerOn({ greeting, soundOn, tasks, onDone }: PowerOnProps) {
  const [scene, setScene] = useState<Scene>("black");
  const [completed, setCompleted] = useState(0);
  const [label, setLabel] = useState("");
  const [warning, setWarning] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const reduced = useRef(prefersReducedMotion()).current;
  const taskList = useRef(tasks).current;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const finishedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setLeaving(true);
    timersRef.current.push(window.setTimeout(() => doneRef.current(), reduced ? 0 : 480));
  };

  useEffect(() => {
    let alive = true;
    const timers = timersRef.current;
    const later = (ms: number, fn: () => void) => {
      timers.push(window.setTimeout(() => alive && fn(), ms));
    };

    if (soundOn) later(T_GLOW - 120, () => sound.powerOn());
    later(T_GLOW, () => setScene("glow"));
    later(T_LOGO, () => setScene("logo"));
    later(T_BOOT, () => {
      setScene("boot");
      const started = performance.now();
      void (async () => {
        let failed = false;
        for (let i = 0; i < taskList.length; i++) {
          if (!alive) return;
          setLabel(taskList[i].label);
          try {
            await taskList[i].run();
          } catch {
            failed = true;
          }
          if (!alive) return;
          setCompleted(i + 1);
        }
        if (failed) setWarning(true);
        const wait = Math.max(0, MIN_BOOT_MS - (performance.now() - started));
        await new Promise<void>((resolve) => timers.push(window.setTimeout(resolve, wait)));
        if (!alive) return;
        setScene("welcome");
        later(WELCOME_MS, finish);
      })();
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      alive = false;
      window.removeEventListener("keydown", onKey);
      timers.forEach((id) => window.clearTimeout(id));
      timers.length = 0;
    };
    // The sequence runs once per power-on. Props are captured on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const total = taskList.length;
  const segments = 10;
  const filled = scene === "welcome" ? segments : Math.round((completed / Math.max(1, total)) * segments);
  const showLogo = scene === "logo" || scene === "boot" || scene === "welcome";

  return (
    <div
      role="dialog"
      aria-label="Starting Pocket Garden"
      className="absolute inset-0 z-[60] flex flex-col items-center justify-center overflow-hidden bg-[#050309] transition-opacity duration-[480ms] ease-out"
      style={{ opacity: leaving ? 0 : 1 }}
    >
      {/* Soft purple light from the centre of the screen */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 transition-opacity duration-[1100ms] ease-out"
        style={{
          opacity: scene === "black" ? 0 : scene === "glow" ? 0.9 : scene === "welcome" ? 0.5 : 0.7,
          background:
            "radial-gradient(circle at 50% 46%, rgba(169,146,210,0.42) 0%, rgba(110,85,160,0.14) 32%, transparent 62%)",
        }}
      />
      {scene !== "black" && !reduced && <PixelParticles />}

      {scene === "glow" && (
        <span
          aria-hidden
          className="power-dot absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#E8DDF7] shadow-[0_0_22px_8px_rgba(169,146,210,0.6)]"
          style={{ animation: reduced ? undefined : "powerDot 700ms ease-out both" }}
        />
      )}

      {showLogo && (
        <div className="relative z-10 flex flex-col items-center text-center">
          <span style={{ animation: reduced ? undefined : "bootLogoIn 1100ms cubic-bezier(.2,.8,.2,1) both" }}>
            <PixelTulip size={58} petal="#C6A6F2" highlight="#F2C6DC" />
          </span>
          <h1
            className="mt-4 font-pixel text-[15px] tracking-[0.16em] text-[#F6EEDC]"
            style={{
              animation: reduced ? undefined : "bootLogoIn 1100ms 150ms cubic-bezier(.2,.8,.2,1) both",
              textShadow: "0 0 18px rgba(198,179,216,0.75)",
            }}
          >
            POCKET GARDEN
          </h1>
          <p
            className="mt-2 font-hand text-[19px] text-[#C6B3D8]"
            style={{ animation: reduced ? undefined : "bootFade 900ms 500ms ease-out both" }}
          >
            a little world i kept for you
          </p>
        </div>
      )}

      {(scene === "boot" || scene === "welcome") && (
        <div className="absolute bottom-[14%] left-0 right-0 z-10 flex flex-col items-center gap-3 px-8">
          {scene === "welcome" ? (
            <WelcomeCard greeting={greeting} />
          ) : (
            <>
              <div className="grid grid-cols-10 gap-[3px]" role="progressbar" aria-label="Starting up" aria-valuemin={0} aria-valuemax={segments} aria-valuenow={filled}>
                {Array.from({ length: segments }, (_, i) => (
                  <span
                    key={i}
                    className="h-[7px] w-[9px] rounded-[2px] transition-colors duration-300"
                    style={{
                      background: i < filled ? "linear-gradient(#E8B4CB,#A992D2)" : "rgba(211,194,238,0.14)",
                      boxShadow: i < filled ? "0 0 8px rgba(232,180,203,0.5)" : "none",
                    }}
                  />
                ))}
              </div>
              <p className="min-h-[18px] font-vt text-[15px] tracking-wide text-[#C6B3D8]" role="status" aria-live="polite">
                {label}
              </p>
              {warning && (
                <p className="font-vt text-[13px] text-[#E8B4CB]/80">
                  Some things didn&apos;t load. The phone still opens.
                </p>
              )}
            </>
          )}
        </div>
      )}

      {scene !== "black" && !leaving && (
        <button
          type="button"
          onClick={finish}
          className="absolute bottom-3 right-4 z-20 rounded-full border border-white/15 bg-white/[0.04] px-3 py-1 font-vt text-[14px] tracking-wide text-[#D3C2EE]/80 transition active:scale-95"
        >
          Skip
        </button>
      )}
    </div>
  );
}

function WelcomeCard({ greeting }: { greeting: string }) {
  const now = useNow(10_000);
  const clock = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: true });
  const date = now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
  return (
    <div className="flex flex-col items-center text-center" style={{ animation: "welcomeIn 700ms cubic-bezier(.2,.8,.2,1) both" }}>
      <PixelStar size={14} color="#F3E6C8" />
      <p className="mt-2 font-vt text-[17px] capitalize tracking-wide text-[#D3C2EE]">{date}</p>
      <p className="font-vt text-[52px] leading-none tabular-nums text-[#F6EEDC]" style={{ textShadow: "0 0 22px rgba(198,179,216,0.7)" }}>
        {clock}
      </p>
      <p className="mt-3 font-hand text-[19px] text-[#C6B3D8]">{greeting}</p>
    </div>
  );
}

/** Slow pixel motes drifting up. Drawn on one canvas, capped in count, paused when hidden. */
function PixelParticles() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h };
    };
    let { w, h } = size();
    const colors = ["#D3C2EE", "#E8B4CB", "#F3E6C8", "#A992D2"];
    const motes = Array.from({ length: 30 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      v: 8 + Math.random() * 16,
      s: Math.random() * Math.PI * 2,
      size: Math.random() < 0.3 ? 3 : 2,
      c: colors[Math.floor(Math.random() * colors.length)],
      a: 0.25 + Math.random() * 0.6,
    }));
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      g.clearRect(0, 0, w, h);
      for (const m of motes) {
        m.y -= m.v * dt;
        m.x += Math.sin(now / 900 + m.s) * 0.15;
        if (m.y < -6) {
          m.y = h + 6;
          m.x = Math.random() * w;
        }
        g.globalAlpha = m.a;
        g.fillStyle = m.c;
        g.fillRect(Math.round(m.x), Math.round(m.y), m.size, m.size);
      }
      g.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const onResize = () => {
      ({ w, h } = size());
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
}
