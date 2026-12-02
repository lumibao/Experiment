import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ChevronLeft, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { sound } from "../sound";
import { H, W, type GameId, type GameLogic } from "./engine";
import { fx } from "./fx";
import { GameIcon } from "./icons";
import { createStarCatcher } from "./games/starCatcher";
import { createGardenFishing } from "./games/gardenFishing";
import { createPixelRunner } from "./games/pixelRunner";
import { createGemMatch } from "./games/gemMatch";
import { createLanternSnake } from "./games/snake";
import { createStarBreaker } from "./games/starBreaker";
import { createGardenWhack } from "./games/gardenWhack";
import {
  ACHIEVEMENTS,
  GAME_NAMES,
  loadArcade,
  recordRun,
  type Achievement,
  type ArcadeState,
  type RunResult,
} from "./store";

interface PixelArcadeAppProps {
  onBack: () => void;
}

const FACTORIES: Record<GameId, () => GameLogic> = {
  star: createStarCatcher,
  fishing: createGardenFishing,
  runner: createPixelRunner,
  gem: createGemMatch,
  snake: createLanternSnake,
  breaker: createStarBreaker,
  mole: createGardenWhack,
};

const CONTROLS: Record<GameId, string> = {
  star: "Drag the basket, or use ← →. Dark clouds cost a life.",
  fishing: "Tap when the bobber shouts TAP! Early taps spook the fish. Three misses end the day.",
  runner: "Tap to jump. Bees hover at jump height, so don't jump into them.",
  gem: "Tap a gem, then tap a neighbour to swap. Make lines of three.",
  snake: "Swipe to steer, or tap the left or right half to turn. Eat lanterns. Walls and your own tail end the run.",
  breaker: "Drag to move the paddle. Tap to launch the ball. Break every brick to clear the level.",
  mole: "Tap the moles before they hide. Golden moles give five, rocks cost two. You have 45 seconds.",
};

const GAME_ORDER: GameId[] = ["star", "fishing", "runner", "gem", "snake", "breaker", "mole"];

/** Music on/off. The loop only plays while a game is running. */
function MusicToggle({ running }: { running: boolean }) {
  const [on, setOn] = useState(() => sound.isMusicOn());
  return (
    <button
      type="button"
      onClick={() => {
        sound.tap();
        const next = !on;
        sound.setMusic(next);
        if (next && running) sound.startMusic();
        setOn(next);
      }}
      aria-label={on ? "Turn music off" : "Turn music on"}
      aria-pressed={on}
      className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-[#FBF7FE] transition active:scale-90"
    >
      {on ? <Volume2 size={16} /> : <VolumeX size={16} />}
    </button>
  );
}

interface Outcome {
  score: number;
  newBest: boolean;
  unlocked: Achievement[];
}

type Phase = "ready" | "running" | "paused" | "over";

/** Game menu, achievements, and the shared game shell. */
export function PixelArcadeApp({ onBack }: PixelArcadeAppProps) {
  const [arcade, setArcade] = useState<ArcadeState>(() => loadArcade());
  const [playing, setPlaying] = useState<GameId | null>(null);
  const unlockedCount = ACHIEVEMENTS.filter((a) => arcade.achievements[a.id]).length;

  if (playing) {
    return (
      <GameShell
        key={playing}
        game={playing}
        best={arcade.best[playing]}
        onFinish={(result: RunResult) => {
          const out = recordRun(arcade, result);
          setArcade(out.state);
          return { score: result.score, newBest: out.newBest, unlocked: out.unlocked };
        }}
        onMenu={() => setPlaying(null)}
      />
    );
  }

  return (
    <div className="anim-app-open relative flex h-full min-h-0 flex-col overflow-hidden bg-gradient-to-b from-[#150E26] via-[#1A1232] to-[#0B0814]">
      <header className="flex shrink-0 items-center justify-between px-2.5 pb-1.5 pt-[max(10px,env(safe-area-inset-top))]">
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
        <h2 className="font-pixel text-[8px] tracking-wider text-[#FBF7FE]">PIXEL ARCADE</h2>
        <div className="flex items-center gap-1.5">
          <span className="font-vt text-[16px] text-[#D3C2EE]" aria-label={`${unlockedCount} of ${ACHIEVEMENTS.length} achievements`}>
            ★ {unlockedCount}/{ACHIEVEMENTS.length}
          </span>
          <MusicToggle running={false} />
        </div>
      </header>

      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pb-[max(18px,env(safe-area-inset-bottom))]">
        <div className="grid grid-cols-2 gap-2.5">
          {GAME_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                sound.tap();
                setPlaying(id);
              }}
              aria-label={`Play ${GAME_NAMES[id]}`}
              className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-left transition hover:bg-white/[0.08] active:scale-95"
            >
              <span className="flex items-start justify-between gap-2">
                <span className="grid h-12 w-12 place-items-center rounded-xl border border-white/10 bg-[#120C24]">
                  <GameIcon id={id} size={34} />
                </span>
                <span className="font-vt text-[20px] leading-none text-[#E8B4CB]">best {arcade.best[id]}</span>
              </span>
              <span className="mt-2 font-pixel text-[8px] leading-relaxed text-[#F3E6C8]">{GAME_NAMES[id].toUpperCase()}</span>
              <span className="mt-2 text-[11px] leading-snug text-[#B9A9D6]">{CONTROLS[id]}</span>
              <span className="mt-3 flex items-center gap-1 text-[12px] font-semibold text-[#FBF7FE]">
                <Play size={12} /> Play
              </span>
            </button>
          ))}
        </div>

        <section aria-label="Achievements" className="mt-4">
          <h3 className="font-pixel text-[8px] tracking-wider text-[#D3C2EE]">ACHIEVEMENTS</h3>
          <ul className="mt-2 space-y-1.5">
            {ACHIEVEMENTS.map((a) => {
              const got = Boolean(arcade.achievements[a.id]);
              return (
                <li
                  key={a.id}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${got ? "border-[#F3E6C8]/30 bg-[#F3E6C8]/[0.06]" : "border-white/5 bg-white/[0.02]"}`}
                >
                  <span className={`font-vt text-[18px] leading-none ${got ? "text-[#F3E6C8]" : "text-[#5D418A]"}`} aria-hidden="true">
                    {got ? "★" : "☆"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[12.5px] font-semibold ${got ? "text-[#FBF7FE]" : "text-[#8E80A8]"}`}>{a.title}</span>
                    <span className="block text-[11px] text-[#8E80A8]">{a.desc}</span>
                  </span>
                  <span className="sr-only">{got ? "unlocked" : "locked"}</span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}

interface GameShellProps {
  game: GameId;
  best: number;
  onFinish: (result: RunResult) => Outcome;
  onMenu: () => void;
}

function GameShell({ game, best, onFinish, onMenu }: GameShellProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Create the game once. (A plain useRef(FACTORIES[game]()) would rebuild it on every render.)
  const [initialLogic] = useState<GameLogic>(() => FACTORIES[game]());
  const logicRef = useRef<GameLogic>(initialLogic);
  const runningRef = useRef(false);
  const finishedRef = useRef(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;
  const [phase, setPhase] = useState<Phase>("ready");
  const phaseRef = useRef<Phase>("ready");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [finalScore, setFinalScore] = useState(0);

  // Single rAF loop for the lifetime of this shell.
  useEffect(() => {
    const canvas = canvasRef.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g) return;
    g.imageSmoothingEnabled = false;
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(1 / 30, (now - last) / 1000);
      last = now;
      const logic = logicRef.current;
      if (runningRef.current && !logic.over) logic.update(dt);
      fx.step(dt);
      const [ox, oy] = fx.offset();
      g.fillStyle = "#08060F";
      g.fillRect(0, 0, W, H);
      g.save();
      g.translate(ox, oy);
      logic.draw(g);
      fx.render(g);
      g.restore();
      if (runningRef.current && logic.over && !finishedRef.current) {
        finishedRef.current = true;
        runningRef.current = false;
        sound.stopMusic();
        const score = logic.score;
        const result = onFinishRef.current({ game, score, flags: [...logic.flags] });
        phaseRef.current = "over";
        setFinalScore(score);
        setOutcome(result);
        setPhase("over");
        if (result.unlocked.length > 0) sound.starChime(0);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      sound.stopMusic();
    };
  }, [game]);

  // Phase changes update the ref right away, so input in the same tick is not dropped.
  const setPhaseNow = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };
  const start = () => {
    if (phaseRef.current !== "ready") return;
    runningRef.current = true;
    setPhaseNow("running");
    sound.startMusic();
  };
  const pause = () => {
    if (phaseRef.current !== "running") return;
    runningRef.current = false;
    setPhaseNow("paused");
    sound.stopMusic();
  };
  const resume = () => {
    if (phaseRef.current !== "paused") return;
    runningRef.current = true;
    setPhaseNow("running");
    sound.startMusic();
  };
  const restart = () => {
    logicRef.current = FACTORIES[game]();
    finishedRef.current = false;
    setOutcome(null);
    runningRef.current = true;
    setPhaseNow("running");
    sound.startMusic();
  };

  // Pause when the app is backgrounded. Keys drive the game while it runs.
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "hidden") pause();
    };
    const onKey = (e: KeyboardEvent, down: boolean) => {
      const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", "Enter", "KeyA", "KeyD", "KeyW"];
      if (!keys.includes(e.code)) return;
      e.preventDefault();
      if (down && !e.repeat && phaseRef.current === "ready") start();
      if (phaseRef.current === "running") logicRef.current.key(e.code, down);
    };
    const kd = (e: KeyboardEvent) => onKey(e, true);
    const ku = (e: KeyboardEvent) => onKey(e, false);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      runningRef.current = false;
      sound.stopMusic();
    };
    // start/pause read refs only, so they are safe to capture once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toLogical = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - rect.left) / rect.width) * W, y: ((e.clientY - rect.top) / rect.height) * H };
  };

  const onDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (phaseRef.current === "ready") start();
    if (phaseRef.current !== "running") return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const p = toLogical(e);
    logicRef.current.pointer("down", p.x, p.y);
  };
  const onMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (phaseRef.current !== "running") return;
    const p = toLogical(e);
    logicRef.current.pointer("move", p.x, p.y);
  };
  const onUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (phaseRef.current !== "running") return;
    const p = toLogical(e);
    logicRef.current.pointer("up", p.x, p.y);
  };

  return (
    <div className="anim-app-open relative flex h-full min-h-0 flex-col overflow-hidden bg-gradient-to-b from-[#150E26] via-[#1A1232] to-[#0B0814]">
      <header className="relative z-20 flex shrink-0 items-center justify-between px-2.5 pb-1.5 pt-[max(10px,env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={() => {
            runningRef.current = false;
            sound.tap();
            onMenu();
          }}
          aria-label="Back to the arcade menu"
          className="flex items-center gap-1 rounded-xl px-2 py-1.5 text-[12px] font-medium text-[#D3C2EE] transition hover:bg-white/10 active:scale-95"
        >
          <ChevronLeft size={16} />
          <span>Arcade</span>
        </button>
        <h2 className="max-w-[55%] truncate font-pixel text-[8px] tracking-wider text-[#FBF7FE]">{GAME_NAMES[game].toUpperCase()}</h2>
        <div className="flex items-center gap-1.5">
          <MusicToggle running={phase === "running"} />
          {phase === "running" ? (
            <button
              type="button"
              onClick={() => {
                sound.tap();
                pause();
              }}
              aria-label="Pause"
              className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-[#FBF7FE] transition active:scale-90"
            >
              <Pause size={16} />
            </button>
          ) : (
            <span className="h-9 w-9" aria-hidden="true" />
          )}
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 pb-3">
        {/* Width-led sizing keeps the 180:260 aspect; the height cap keeps the whole game on screen. */}
        <div className="relative" style={{ width: `min(100%, calc((100dvh - 150px) * ${W} / ${H}))` }}>
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            role="img"
            aria-label={`${GAME_NAMES[game]} game screen. ${CONTROLS[game]}`}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            className="block w-full touch-none select-none rounded-[18px] ring-1 ring-[#E8B4CB]/25"
            style={{ imageRendering: "pixelated", aspectRatio: `${W} / ${H}`, height: "auto" }}
          />

          {phase === "ready" && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-[18px] bg-[#08060F]/55 p-4 text-center">
              <p className="font-pixel text-[9px] leading-relaxed text-[#F3E6C8]">{GAME_NAMES[game].toUpperCase()}</p>
              <p className="max-w-[240px] text-[12px] leading-relaxed text-[#D3C2EE]">{CONTROLS[game]}</p>
              <button
                type="button"
                onClick={() => {
                  sound.tap();
                  start();
                }}
                className="pointer-events-auto flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#6E55A0] to-[#5D418A] px-5 py-2.5 text-[13px] font-semibold text-white transition active:scale-95"
              >
                <Play size={14} /> Start
              </button>
            </div>
          )}

          {phase === "paused" && (
            <div role="dialog" aria-label="Paused" className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-[18px] bg-[#08060F]/75 p-4 text-center">
              <p className="font-pixel text-[9px] text-[#F3E6C8]">PAUSED</p>
              <button
                type="button"
                onClick={() => {
                  sound.tap();
                  resume();
                }}
                className="flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#6E55A0] to-[#5D418A] px-5 py-2.5 text-[13px] font-semibold text-white transition active:scale-95"
              >
                <Play size={14} /> Resume
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.tap();
                  onMenu();
                }}
                className="rounded-2xl border border-white/15 bg-white/5 px-5 py-2 text-[12.5px] font-semibold text-[#FBF7FE] transition active:scale-95"
              >
                Quit to arcade
              </button>
            </div>
          )}

          {phase === "over" && outcome && (
            <div role="dialog" aria-label="Game over" className="anim-fade-soft absolute inset-0 flex flex-col items-center justify-center gap-2.5 rounded-[18px] bg-[#08060F]/94 p-4 text-center">
              <p className="font-pixel text-[9px] text-[#E8B4CB]">GAME OVER</p>
              <p className="font-vt text-[34px] leading-none text-[#F3E6C8]">{finalScore}</p>
              <p className="text-[11.5px] text-[#D3C2EE]">
                {outcome.newBest ? "New best!" : `Best ${Math.max(best, finalScore)}`}
              </p>
              {outcome.unlocked.length > 0 && (
                <ul className="space-y-1" aria-label="Achievements unlocked">
                  {outcome.unlocked.map((a) => (
                    <li key={a.id} className="text-[11.5px] text-[#F3E6C8]">
                      ★ Unlocked: {a.title}
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-1 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sound.tap();
                    restart();
                  }}
                  className="flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#6E55A0] to-[#5D418A] px-4 py-2.5 text-[12.5px] font-semibold text-white transition active:scale-95"
                >
                  <RotateCcw size={13} /> Play again
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.tap();
                    onMenu();
                  }}
                  className="rounded-2xl border border-white/15 bg-white/5 px-4 py-2.5 text-[12.5px] font-semibold text-[#FBF7FE] transition active:scale-95"
                >
                  Menu
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
