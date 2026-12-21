import { useState, type FormEvent } from "react";
import { Check, ChevronUp, Pause, Pencil, Play, SkipForward } from "lucide-react";
import type { NowPlayingSummary } from "../types";
import { useNow } from "../hooks/useNow";
import { sound } from "../sound";
import { useSwipe } from "../hooks/useSwipe";
import { DEFAULT_LOCK_GREETING, LOCK_NOTIFICATION, TIME_GREETINGS } from "../content";
import { PixelLettersIcon, PixelMusicIcon } from "./PixelArt";

interface LockScreenProps {
  greeting: string;
  onUpdateGreeting: (greeting: string) => void;
  onUnlock: () => void;
  nowPlaying: NowPlayingSummary;
}

/**
 * Lock screen motes. Fixed positions and timings, so the drift is the same every time and costs
 * only transform and opacity. Reduced motion hides them.
 */
const MOTES = [
  { x: 12, y: 78, d: 0, t: 12, dx: 18 }, { x: 26, y: 64, d: 2.4, t: 14, dx: -12 },
  { x: 40, y: 86, d: 4.1, t: 11, dx: 10 }, { x: 58, y: 70, d: 1.2, t: 13, dx: -16 },
  { x: 72, y: 82, d: 5.3, t: 15, dx: 14 }, { x: 86, y: 60, d: 3.0, t: 12, dx: -8 },
  { x: 20, y: 40, d: 6.2, t: 16, dx: 9 }, { x: 80, y: 36, d: 0.4, t: 13, dx: -10 },
];

/** Keeps taps on buttons inside the lock screen from also unlocking the phone. */
const isolate = (e: { stopPropagation: () => void }) => e.stopPropagation();

/** The colon in the clock blinks slowly, in steps, so the time reads as alive without moving the digits. */
function Clock({ text }: { text: string }) {
  const at = text.indexOf(":");
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <span className="lock-colon">:</span>
      {text.slice(at + 1)}
    </>
  );
}

function greetingForHour(hour: number): string {
  if (hour >= 22 || hour < 5) return TIME_GREETINGS.night;
  if (hour < 12) return TIME_GREETINGS.morning;
  if (hour < 18) return TIME_GREETINGS.afternoon;
  return TIME_GREETINGS.evening;
}

export function LockScreen({ greeting, onUpdateGreeting, onUnlock, nowPlaying }: LockScreenProps) {
  const now = useNow(10_000);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(greeting);
  const [lift, setLift] = useState(0);

  const clock = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: true });
  const date = now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });

  // Swiping or tapping only asks for the passcode. The phone unlocks after the code is accepted.
  const unlock = () => {
    onUnlock();
  };

  // Swipe up follows the finger and unlocks past the commit distance; a plain tap also unlocks.
  const swipe = useSwipe({
    directions: ["up"],
    commitDistance: 96,
    flickVelocity: 0.5,
    onMove: (p) => setLift(p),
    onCommit: () => {
      setLift(0);
      unlock();
    },
    onCancel: () => setLift(0),
    onTap: unlock,
    ignore: () => editing,
  });

  const saveGreeting = (e: FormEvent) => {
    e.preventDefault();
    onUpdateGreeting(draft.trim() || DEFAULT_LOCK_GREETING);
    setEditing(false);
    sound.tap();
  };

  return (
    <div
      className="lock-root relative flex min-h-0 flex-1 touch-none select-none flex-col items-center overflow-hidden px-5 pb-5 pt-9 text-center"
      {...swipe}
      style={{
        transform: lift > 0 ? `translate3d(0, ${-lift * 0.35}px, 0)` : undefined,
        opacity: lift > 0 ? Math.max(0.35, 1 - lift / 260) : undefined,
        transition: lift > 0 ? "none" : "transform 320ms cubic-bezier(.2,.8,.2,1), opacity 320ms",
      }}
    >
      {/* Atmosphere: one soft light behind the clock, and a few motes. Both sit under the content. */}
      <div aria-hidden="true" className="lock-glow pointer-events-none absolute inset-0" />
      {MOTES.map((m, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="lock-mote pointer-events-none absolute"
          style={{ left: `${m.x}%`, top: `${m.y}%`, animationDelay: `${m.d}s`, animationDuration: `${m.t}s`, ["--x" as string]: `${m.dx}px` }}
        />
      ))}

      {/* The wake-up sequence: date, clock, greeting, the personal line, notification, music, then the unlock hint. */}
      <p className="lock-enter font-vt text-[17px] capitalize tracking-wide text-[#D3C2EE]" style={{ ["--d" as string]: "0ms" }}>{date}</p>
      <h1
        className="lock-enter relative mt-1 font-vt text-[68px] leading-none tabular-nums text-[#F6EEDC]"
        style={{ textShadow: "0 0 22px rgba(198,179,216,0.7)", ["--d" as string]: "120ms" }}
      >
        <Clock text={clock} />
      </h1>
      <p className="lock-enter mt-2 font-vt text-[17px] text-[#C6B3D8]" style={{ ["--d" as string]: "260ms" }}>{greetingForHour(now.getHours())}</p>

      {/* Editable personal greeting */}
      <div className="lock-enter mt-5 w-full" style={{ ["--d" as string]: "320ms" }} onPointerDown={isolate} onPointerUp={isolate}>
        {editing ? (
          <form
            onSubmit={saveGreeting}
            className="mx-auto flex max-w-[300px] items-center gap-2 rounded-2xl border border-[#E8B4CB]/40 bg-[#140D26]/85 px-3 py-2"
          >
            <input
              autoFocus
              value={draft}
              maxLength={70}
              onChange={(e) => setDraft(e.target.value)}
              aria-label="Edit lock screen greeting"
              className="min-w-0 flex-1 bg-transparent font-hand text-[22px] text-[#FFF8EC] outline-none"
            />
            <button
              type="submit"
              aria-label="Save greeting"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#8A64B8] text-white"
            >
              <Check size={15} />
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraft(greeting);
              setEditing(true);
              sound.tap();
            }}
            className="group mx-auto block max-w-[300px] rounded-xl px-2 py-1 transition hover:bg-white/5"
            title="Tap to write a new line here"
          >
            <span
              className="font-hand text-[30px] leading-tight text-[#FFF8EC]"
              style={{ textShadow: "2px 2px 0 rgba(13,8,23,0.6)" }}
            >
              {greeting}
            </span>
            <Pencil size={11} className="ml-1 inline text-[#C6B3D8]/55 group-hover:text-white" />
          </button>
        )}
      </div>

      {/* Notification */}
      <div className="lock-enter mt-5 flex w-full max-w-[290px] items-center gap-2.5 rounded-2xl border border-white/15 bg-white/10 px-3 py-2 text-left backdrop-blur-md" style={{ ["--d" as string]: "440ms" }}>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#2C1E4B]">
          <PixelLettersIcon size={18} />
        </span>
        <span className="min-w-0">
          <span className="block text-[10px] uppercase tracking-wider text-[#C6B3D8]">Letters</span>
          <span className="block text-[12px] leading-snug text-[#FBF7FE]">{LOCK_NOTIFICATION}</span>
        </span>
      </div>

      {/* Now playing (controls stop propagation so they never unlock) */}
      {nowPlaying.title && (
        <div
          className="lock-enter mt-4 flex w-full max-w-[290px] items-center gap-2.5 rounded-2xl border border-[#E8B4CB]/25 bg-[#1B1231]/75 p-2.5 text-left backdrop-blur-md"
          style={{ ["--d" as string]: "540ms" }}
          onPointerDown={isolate}
          onPointerUp={isolate}
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#A992D2] to-[#C98AA6]">
            <PixelMusicIcon size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold text-[#FBF7FE]">{nowPlaying.title}</span>
            <span className="block truncate text-[11px] text-[#C6B3D8]">{nowPlaying.artist}</span>
          </span>
          <button
            type="button"
            onClick={nowPlaying.onTogglePlay}
            aria-label={nowPlaying.isPlaying ? "Pause song" : "Play song"}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/12 text-white transition active:scale-90"
          >
            {nowPlaying.isPlaying ? <Pause size={15} /> : <Play size={15} className="ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={nowPlaying.onNext}
            aria-label="Next song"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[#E7DCEC] transition active:scale-90 hover:bg-white/10"
          >
            <SkipForward size={15} />
          </button>
        </div>
      )}

      {/* Unlock hint — also a real button for keyboard users */}
      <button
        type="button"
        onClick={unlock}
        onPointerDown={isolate}
        onPointerUp={isolate}
        aria-label="Unlock phone"
        className="lock-enter mt-auto flex flex-col items-center gap-1 pt-6 text-[#D3C2EE] transition active:scale-95"
        style={{ ["--d" as string]: "660ms" }}
      >
        <ChevronUp size={22} className="anim-swipe-hint text-[#E8B4CB]" />
        <span className="font-vt text-[17px] tracking-wide" style={{ textShadow: "0 1px 6px rgba(13,8,23,0.95), 0 0 2px rgba(13,8,23,0.9)" }}>swipe up or tap to open</span>
        {/* The track fills as the finger travels, so the swipe has a visible, honest progress. */}
        <span aria-hidden="true" className="lock-track mt-1 block h-[4px] w-24 overflow-hidden bg-white/15">
          <span className="lock-fill block h-full w-full bg-[#E8B4CB]" style={{ transform: `scaleX(${Math.min(1, lift / 96)})` }} />
        </span>
      </button>
    </div>
  );
}
