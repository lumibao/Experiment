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

/** Keeps taps on buttons inside the lock screen from also unlocking the phone. */
const isolate = (e: { stopPropagation: () => void }) => e.stopPropagation();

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
      className="relative flex min-h-0 flex-1 touch-none select-none flex-col items-center overflow-hidden px-5 pb-5 pt-9 text-center"
      {...swipe}
      style={{
        transform: lift > 0 ? `translate3d(0, ${-lift * 0.35}px, 0)` : undefined,
        opacity: lift > 0 ? Math.max(0.35, 1 - lift / 260) : undefined,
        transition: lift > 0 ? "none" : "transform 320ms cubic-bezier(.2,.8,.2,1), opacity 320ms",
      }}
    >
      <p className="font-vt text-[17px] capitalize tracking-wide text-[#D3C2EE]">{date}</p>
      <h1
        className="mt-1 font-vt text-[68px] leading-none tabular-nums text-[#F6EEDC]"
        style={{ textShadow: "0 0 22px rgba(198,179,216,0.7)" }}
      >
        {clock}
      </h1>
      <p className="mt-2 font-vt text-[17px] text-[#C6B3D8]">{greetingForHour(now.getHours())}</p>

      {/* Editable personal greeting */}
      <div className="mt-5 w-full" onPointerDown={isolate} onPointerUp={isolate}>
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
      <div className="mt-5 flex w-full max-w-[290px] items-center gap-2.5 rounded-2xl border border-white/15 bg-white/10 px-3 py-2 text-left backdrop-blur-md">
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
          className="mt-4 flex w-full max-w-[290px] items-center gap-2.5 rounded-2xl border border-[#E8B4CB]/25 bg-[#1B1231]/75 p-2.5 text-left backdrop-blur-md"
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
        className="mt-auto flex flex-col items-center gap-1 pt-6 text-[#D3C2EE] transition active:scale-95"
      >
        <ChevronUp size={22} className="anim-swipe-hint text-[#E8B4CB]" />
        <span className="font-vt text-[17px] tracking-wide">swipe up or tap to open</span>
      </button>
    </div>
  );
}
