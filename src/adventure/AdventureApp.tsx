import { useEffect, useReducer, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Play, Save } from "lucide-react";
import { sound } from "../sound";
import { advanceDialogue, cleanName, chapterOf, HEROINE_NAME_MAX, newGame, resumeGame, snapshotOf, tryStep, update, type Dir, type Effect, type Game } from "./engine";
import { drawAdventure, VIEW_H, VIEW_W } from "./render";
import { backupExistingSave, loadAdventure, saveAdventure, type AdventureSave } from "./save";
import { CHAPTERS, TOTAL_SHARDS } from "./world";

interface AdventureAppProps {
  onBack: () => void;
}

type Screen = "title" | "name" | "play";

const KEY_DIRS: Record<string, Dir> = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
};

const isLandscape = () => (typeof window === "undefined" ? true : window.innerWidth >= window.innerHeight);

/**
 * Hatsuki & the Starbound Expedition. D-pad only, landscape.
 * Progress saves at checkpoints and when the player presses Save.
 */
export function AdventureApp({ onBack }: AdventureAppProps) {
  const [screen, setScreen] = useState<Screen>("title");
  const [save, setSave] = useState<AdventureSave | null>(() => loadAdventure());
  const [landscape, setLandscape] = useState(isLandscape);
  const [paused, setPaused] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [showHelp, setShowHelp] = useState(false);
  const [, redraw] = useReducer((n: number) => n + 1, 0);

  const gameRef = useRef<Game | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const heldRef = useRef<Dir | null>(null);
  const pausedRef = useRef(false);
  const landscapeRef = useRef(landscape);
  pausedRef.current = paused;
  landscapeRef.current = landscape;

  // Size the game view to fit its own stage, not the viewport, so it works inside any phone frame.
  const stageRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ w: VIEW_W, h: VIEW_H });
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      // Layout size, not the transformed rect: the app-open animation scales the phone briefly.
      const k = Math.min(el.clientWidth / VIEW_W, el.clientHeight / VIEW_H);
      if (k > 0) setFit({ w: Math.floor(VIEW_W * k), h: Math.floor(VIEW_H * k) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [screen]);

  // Track orientation so the game only runs sideways.
  useEffect(() => {
    const on = () => setLandscape(isLandscape());
    window.addEventListener("resize", on);
    window.addEventListener("orientationchange", on);
    on();
    return () => {
      window.removeEventListener("resize", on);
      window.removeEventListener("orientationchange", on);
    };
  }, []);

  /** Write the save file. Only the adventure key is touched. */
  const persist = (game: Game, completed = false) => {
    const next: AdventureSave = {
      version: 1,
      name: game.name,
      current: snapshotOf(game),
      checkpoint: game.checkpoint,
      completed: completed || game.ending,
      updatedAt: new Date().toISOString(),
    };
    if (saveAdventure(next)) {
      setSave(next);
      return true;
    }
    return false;
  };

  const handleEffects = (game: Game, effects: Effect[]) => {
    for (const e of effects) {
      if (e.type === "save") persist(game);
      else if (e.type === "ending") {
        persist(game, true);
        sound.secretUnlock();
      } else if (e.type === "shard") sound.starChime(0);
      else if (e.type === "chapter") sound.starChime(1);
      else if (e.type === "splash" || e.type === "tap") sound.tap();
    }
  };

  // Single animation loop for the play screen.
  useEffect(() => {
    if (screen !== "play") return;
    const canvas = canvasRef.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g) return;
    g.imageSmoothingEnabled = false;
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(1 / 30, (now - last) / 1000);
      last = now;
      const game = gameRef.current;
      if (game && !pausedRef.current && landscapeRef.current) {
        update(game, dt);
        const held = heldRef.current;
        if (held && game.cooldown <= 0 && !game.dialogue && !game.ending) {
          handleEffects(game, tryStep(game, held));
        }
        drawAdventure(g, game);
        if (game.dirty) {
          game.dirty = false;
          redraw();
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // handleEffects reads only refs and the stable persist closure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  // Keyboard: arrows or WASD move, Space or Enter advances dialogue, Escape pauses.
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (screenRef.current !== "play") return;
      const dir = KEY_DIRS[e.code];
      if (dir) {
        e.preventDefault();
        heldRef.current = dir;
        const game = gameRef.current;
        if (game && !pausedRef.current && game.cooldown <= 0 && !game.dialogue && !game.ending) {
          handleEffectsRef.current(game, tryStep(game, dir));
        }
      } else if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        const game = gameRef.current;
        if (game?.dialogue && !e.repeat) {
          advanceDialogue(game);
          redrawRef.current();
        }
      } else if (e.code === "Escape" && !e.repeat) {
        setPaused((p) => !p);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      const dir = KEY_DIRS[e.code];
      if (dir && heldRef.current === dir) heldRef.current = null;
    };
    const onVis = () => {
      if (document.visibilityState === "hidden") setPaused(true);
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  // Refs used by the one-time keyboard listener.
  const screenRef = useRef<Screen>(screen);
  screenRef.current = screen;
  const handleEffectsRef = useRef(handleEffects);
  handleEffectsRef.current = handleEffects;
  const redrawRef = useRef(redraw);
  redrawRef.current = redraw;

  const startGame = (game: Game) => {
    gameRef.current = game;
    heldRef.current = null;
    setPaused(false);
    setScreen("play");
    persist(game);
  };

  const continueGame = () => {
    if (!save) return;
    const game = resumeGame(save.name, save.current, save.checkpoint);
    gameRef.current = game;
    heldRef.current = null;
    setPaused(false);
    setScreen("play");
  };

  const beginNew = () => {
    const name = cleanName(nameDraft);
    if (save) backupExistingSave();
    startGame(newGame(name));
  };

  const quitToTitle = () => {
    heldRef.current = null;
    gameRef.current = null;
    setPaused(false);
    setSave(loadAdventure());
    setScreen("title");
  };

  // Portrait: ask for a sideways phone. The game does not run until then.
  if (!landscape) {
    return (
      <div className="anim-app-open relative flex h-full min-h-0 flex-col items-center justify-center gap-4 bg-gradient-to-b from-[#150E26] via-[#1A1232] to-[#0B0814] p-6 text-center">
        <div className="grid h-16 w-10 place-items-center rounded-[10px] border-2 border-[#D3C2EE]/60 text-[#D3C2EE]" aria-hidden="true">
          <span className="block h-6 w-4 rounded-sm border border-[#D3C2EE]/60" />
        </div>
        <h2 className="font-pixel text-[9px] leading-relaxed text-[#F3E6C8]">TURN YOUR PHONE SIDEWAYS</h2>
        <p className="max-w-[280px] text-[12.5px] leading-relaxed text-[#D3C2EE]">
          The expedition is played in landscape. It will pick up right where you left it.
        </p>
        <button type="button" onClick={onBack} className="rounded-2xl border border-white/15 bg-white/5 px-5 py-2.5 text-[13px] font-semibold text-[#FBF7FE] transition active:scale-95">
          Back to Home
        </button>
      </div>
    );
  }

  if (screen === "title") {
    const saveChapter = save ? CHAPTERS[save.current.chapter] : null;
    return (
      <div className="anim-app-open relative flex h-full min-h-0 flex-col overflow-y-auto bg-gradient-to-b from-[#150E26] via-[#1A1232] to-[#0B0814] px-6 pb-6 pt-[max(12px,env(safe-area-inset-top))]">
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <h2 className="font-pixel text-[11px] leading-relaxed text-[#F3E6C8]">HATSUKI &amp; THE STARBOUND EXPEDITION</h2>
          <p className="max-w-[360px] text-[12.5px] leading-relaxed text-[#D3C2EE]">
            Six chapters, one compass, and a lot of teamwork. Use the D-pad to walk. Walk into a sign or a friend to talk.
          </p>
          <div className="flex w-full max-w-[260px] flex-col gap-2.5">
            {save && saveChapter && (
              <button type="button" onClick={continueGame} className="flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#6E55A0] to-[#5D418A] px-4 py-3 text-[13px] font-semibold text-white transition active:scale-95">
                <Play size={14} /> Continue
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                sound.tap();
                setNameDraft("");
                setScreen("name");
              }}
              className={`flex items-center justify-center rounded-2xl px-4 py-3 text-[13px] font-semibold transition active:scale-95 ${save ? "border border-white/15 bg-white/5 text-[#FBF7FE]" : "bg-gradient-to-r from-[#6E55A0] to-[#5D418A] text-white"}`}
            >
              New expedition
            </button>
            <button type="button" onClick={() => setShowHelp((v) => !v)} aria-expanded={showHelp} className="rounded-2xl border border-white/10 px-4 py-2.5 text-[12.5px] text-[#D3C2EE] transition active:scale-95">
              {showHelp ? "Hide how to play" : "How to play"}
            </button>
            <button type="button" onClick={onBack} className="rounded-2xl px-4 py-2 text-[12px] text-[#8E80A8] transition active:scale-95">
              Back to Home
            </button>
          </div>
          {save && saveChapter && (
            <p className="text-[11.5px] text-[#B9A9D6]">
              Saved: {save.name} · Chapter {save.current.chapter + 1}, {saveChapter.title} · {save.current.shards}/{TOTAL_SHARDS} shards
              {save.completed ? " · complete" : ""}
            </p>
          )}
          {showHelp && (
            <ul className="max-w-[380px] space-y-1.5 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-left text-[12px] leading-relaxed text-[#D3C2EE]">
              <li>• The D-pad (or arrow keys) is the only movement control.</li>
              <li>• Walk into a sign, a friend, or a gate to use it.</li>
              <li>• Checkpoints (glowing posts) save your progress. A splash in the water sends you back to the last one.</li>
              <li>• Collect 10 star shards to fix the compass. Hatsuki is always two steps behind you.</li>
            </ul>
          )}
        </div>
      </div>
    );
  }

  if (screen === "name") {
    const valid = nameDraft.trim().length > 0;
    return (
      <div className="anim-app-open relative flex h-full min-h-0 flex-col items-center justify-center gap-4 bg-gradient-to-b from-[#150E26] via-[#1A1232] to-[#0B0814] p-6 text-center">
        <h2 className="font-pixel text-[9px] leading-relaxed text-[#F3E6C8]">WHAT SHOULD WE CALL YOU?</h2>
        <label className="flex w-full max-w-[280px] flex-col gap-1.5 text-left">
          <span className="text-[12px] text-[#D3C2EE]">Your name on the expedition ({HEROINE_NAME_MAX} letters at most)</span>
          <input
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value.slice(0, HEROINE_NAME_MAX))}
            onKeyDown={(e) => {
              if (e.key === "Enter" && valid) beginNew();
            }}
            maxLength={HEROINE_NAME_MAX}
            autoComplete="off"
            placeholder="Your name"
            className="rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-[15px] text-[#FBF7FE] outline-none focus:border-[#E8B4CB]/60"
          />
        </label>
        {save && (
          <p className="max-w-[300px] text-[11.5px] leading-relaxed text-[#E8B4CB]">
            This replaces your saved expedition. A copy of the old save is kept as a backup.
          </p>
        )}
        <div className="flex gap-2.5">
          <button type="button" onClick={() => setScreen("title")} className="rounded-2xl border border-white/15 bg-white/5 px-4 py-2.5 text-[13px] text-[#FBF7FE] transition active:scale-95">
            Back
          </button>
          <button
            type="button"
            disabled={!valid}
            onClick={() => {
              sound.tap();
              beginNew();
            }}
            className="flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#6E55A0] to-[#5D418A] px-5 py-2.5 text-[13px] font-semibold text-white transition active:scale-95 disabled:opacity-40"
          >
            <Play size={13} /> Begin
          </button>
        </div>
      </div>
    );
  }

  // Play screen. The view fills the stage; controls overlay its corners, so it works in a short landscape frame.
  const game = gameRef.current;
  if (!game) return null;
  const chapter = chapterOf(game);
  const interactive = !paused && !game.dialogue && !game.ending;

  const press = (dir: Dir) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    heldRef.current = dir;
    if (!paused && game.cooldown <= 0 && !game.dialogue && !game.ending) {
      handleEffects(game, tryStep(game, dir));
      redraw();
    }
  };
  const release = (dir: Dir) => () => {
    if (heldRef.current === dir) heldRef.current = null;
  };

  const dpadBtn = (dir: Dir, icon: React.ReactNode, label: string) => (
    <button
      type="button"
      aria-label={`Move ${label}`}
      onPointerDown={press(dir)}
      onPointerUp={release(dir)}
      onPointerCancel={release(dir)}
      onLostPointerCapture={release(dir)}
      onContextMenu={(e) => e.preventDefault()}
      className="grid h-[34px] w-[34px] touch-none select-none place-items-center rounded-xl border border-white/20 bg-[#08060F]/60 text-[#FBF7FE] transition active:scale-95 active:bg-[#6E55A0]/70"
    >
      {icon}
    </button>
  );

  return (
    <div className="anim-app-open relative flex h-full min-h-0 flex-col overflow-hidden bg-[#08060F]">
      <div className="flex min-h-0 flex-1 items-stretch gap-2 px-2 py-1.5">
        <div ref={stageRef} className="flex min-h-0 min-w-0 flex-1 items-center justify-center">
          <div className="relative" style={{ width: fit.w, height: fit.h }}>
            <canvas
              ref={canvasRef}
              width={VIEW_W}
              height={VIEW_H}
              role="img"
              aria-label={`${chapter.title}. ${chapter.objective}`}
              className="block h-full w-full rounded-[12px] ring-1 ring-[#E8B4CB]/25"
              style={{ imageRendering: "pixelated" }}
            />

          <div className={`absolute bottom-2 left-2 z-10 rounded-2xl bg-[#08060F]/45 p-1 ${interactive ? "" : "invisible"}`} aria-hidden={!interactive}>
            {/* D-pad: the only movement control. Sits beside the view, never over it. */}
            <div className="grid grid-cols-3 grid-rows-3 gap-1" role="group" aria-label="D-pad">
              <span />
              {dpadBtn("up", <ChevronUp size={18} />, "up")}
              <span />
              {dpadBtn("left", <ChevronLeft size={18} />, "left")}
              <span />
              {dpadBtn("right", <ChevronRight size={18} />, "right")}
              <span />
              {dpadBtn("down", <ChevronDown size={18} />, "down")}
              <span />
            </div>
          </div>
          <div className={`absolute bottom-2 right-2 z-10 flex flex-col items-end gap-1.5 ${interactive ? "" : "invisible"}`} aria-hidden={!interactive}>
                  <button
                    type="button"
                    onClick={() => {
                      sound.tap();
                      if (persist(game)) {
                        game.toast = { text: "Game saved.", t: 2 };
                        game.dirty = true;
                        redraw();
                      }
                    }}
                    className="flex h-8 items-center gap-1 rounded-lg border border-white/20 bg-[#08060F]/60 px-2.5 text-[11px] font-semibold text-[#FBF7FE] transition active:scale-95"
                  >
                    <Save size={12} /> Save
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.tap();
                      setPaused(true);
                    }}
                    className="h-8 rounded-lg border border-white/20 bg-[#08060F]/60 px-2.5 text-[11px] font-semibold text-[#FBF7FE] transition active:scale-95"
                  >
                    Menu
                  </button>
          </div>
            {game.dialogue && !game.ending && !paused && (
              <div
                role="dialog"
                aria-label={`${game.dialogue.speaker} says`}
                onClick={() => {
                  advanceDialogue(game);
                  redraw();
                }}
                className="anim-fade-soft absolute inset-x-2 bottom-7 cursor-pointer rounded-xl border border-[#E8B4CB]/35 bg-[#120C20]/95 p-2 text-left"
              >
                <p className="font-pixel text-[7px] tracking-wider text-[#E8B4CB]">{game.dialogue.speaker.toUpperCase()}</p>
                <p className="mt-1 text-[12px] leading-snug text-[#FBF7FE]">{game.dialogue.lines[game.dialogue.i]}</p>
                <div className="mt-1 flex items-center justify-between">
                  <span className="text-[10px] text-[#8E80A8]">
                    {game.dialogue.i + 1}/{game.dialogue.lines.length}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      sound.tap();
                      advanceDialogue(game);
                      redraw();
                    }}
                    className="rounded-lg bg-white/10 px-3 py-1 text-[11.5px] font-semibold text-[#FBF7FE] transition active:scale-95"
                  >
                    {game.dialogue.i + 1 >= game.dialogue.lines.length ? "Done" : "Next"}
                  </button>
                </div>
              </div>
            )}

            {paused && !game.ending && (
              <div role="dialog" aria-label="Paused" className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-[12px] bg-[#08060F]/88 p-3 text-center">
                <p className="font-pixel text-[9px] text-[#F3E6C8]">PAUSED</p>
                <button type="button" onClick={() => setPaused(false)} className="flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#6E55A0] to-[#5D418A] px-5 py-2 text-[12.5px] font-semibold text-white transition active:scale-95">
                  <Play size={13} /> Resume
                </button>
                <button
                  type="button"
                  onClick={() => {
                    persist(game);
                    setPaused(false);
                  }}
                  className="flex items-center gap-1.5 rounded-2xl border border-white/15 bg-white/5 px-5 py-2 text-[12.5px] font-semibold text-[#FBF7FE] transition active:scale-95"
                >
                  <Save size={13} /> Save game
                </button>
                <button type="button" onClick={quitToTitle} className="text-[12px] text-[#D3C2EE] underline underline-offset-4 transition active:scale-95">
                  Quit to title (last save is kept)
                </button>
              </div>
            )}

            {game.ending && (
              <div role="dialog" aria-label="Expedition complete" className="anim-fade-soft absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-[12px] bg-[#08060F]/94 p-3 text-center">
                <p className="font-pixel text-[8px] leading-relaxed text-[#F3E6C8]">THE STARBOUND GATE OPENS</p>
                <p className="max-w-[300px] text-[11.5px] leading-snug text-[#D3C2EE]">
                  {game.name} and Hatsuki set the compass right, one shard at a time. Teamwork, and a lot of walking.
                </p>
                <div className="mt-1 flex gap-2">
                  <button type="button" onClick={quitToTitle} className="flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#6E55A0] to-[#5D418A] px-4 py-2 text-[12px] font-semibold text-white transition active:scale-95">
                    Back to title
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNameDraft("");
                      gameRef.current = null;
                      setScreen("name");
                    }}
                    className="rounded-2xl border border-white/15 bg-white/5 px-4 py-2 text-[12px] font-semibold text-[#FBF7FE] transition active:scale-95"
                  >
                    New expedition
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
