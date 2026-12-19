import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { sound } from "../sound";
import { CONSTELLATION_ORDER, worldById, type SceneDef, type UniverseItem, type WorldId } from "./data";
import { Joystick } from "./Joystick";
import { nearestWithin, stepPosition, type Box, type Vec } from "./movement";

const KEY_VEC: Record<string, Vec> = {
  ArrowLeft: { x: -1, y: 0 }, a: { x: -1, y: 0 }, A: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 }, d: { x: 1, y: 0 }, D: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 }, w: { x: 0, y: -1 }, W: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 }, s: { x: 0, y: 1 }, S: { x: 0, y: 1 },
};
const LOOK_KEYS = new Set(["e", "E", "Enter", " "]);

/** Fixed star field, so the sky looks the same every time without random shifts on each render. */
const STARS = Array.from({ length: 36 }, (_, i) => {
  const s = Math.sin((i + 1) * 97.13) * 10000;
  const t = Math.sin((i + 1) * 53.7) * 10000;
  return { x: (s - Math.floor(s)) * 100, y: (t - Math.floor(t)) * 100, d: (i % 5) * 0.6, size: i % 4 === 0 ? 3 : 2 };
});

interface WorldSceneProps {
  world: WorldId;
  scene: SceneDef;
  found: string[];
  reduced: boolean;
  /** Records a find. Returns true the first time an item is found. */
  onFind: (item: UniverseItem) => boolean;
  onMoved: () => void;
  onLeave: () => void;
}

/** One explorable world: a character to move, glowing things to look at, and the words they hold. */
export function WorldScene({ world, scene, found, reduced, onFind, onMoved, onLeave }: WorldSceneProps) {
  const def = worldById(world);
  const posRef = useRef<Vec>(scene.start);
  const playerRef = useRef<HTMLDivElement>(null);
  const farRef = useRef<HTMLDivElement>(null);
  const nearRef = useRef<HTMLDivElement>(null);
  const pressed = useRef(new Set<string>());
  const joy = useRef<Vec>({ x: 0, y: 0 });
  const frozen = useRef(false);
  const movedOnce = useRef(false);
  const nearIdRef = useRef<string | null>(null);
  const foundRef = useRef(found);
  foundRef.current = found;
  const onFindRef = useRef(onFind);
  onFindRef.current = onFind;
  const onMovedRef = useRef(onMoved);
  onMovedRef.current = onMoved;
  const blockers: Box[] = useMemo(() => scene.blockers.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h })), [scene]);
  const blockersRef = useRef(blockers);
  blockersRef.current = blockers;

  const [nearId, setNearId] = useState<string | null>(null);
  const [card, setCard] = useState<{ item: UniverseItem; isNew: boolean } | null>(null);
  const [hint, setHint] = useState("");
  const hintTimer = useRef<number | null>(null);

  const flash = (text: string) => {
    setHint(text);
    if (hintTimer.current) window.clearTimeout(hintTimer.current);
    hintTimer.current = window.setTimeout(() => setHint(""), 2400);
  };

  const look = (item: UniverseItem) => {
    if (frozen.current) return;
    const isNew = !foundRef.current.includes(item.id) && onFindRef.current(item);
    if (isNew) sound.starChime(scene.items.indexOf(item));
    else sound.tap();
    frozen.current = true;
    setCard({ item, isNew });
  };

  const lookNearby = () => {
    const item = nearestWithin(posRef.current, scene.items);
    if (!item) return flash("Walk closer to something that glows.");
    look(item);
  };

  // Keyboard: arrows or WASD to walk, E, Enter, or Space to look.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key in KEY_VEC) {
        e.preventDefault();
        pressed.current.add(e.key);
      } else if (LOOK_KEYS.has(e.key) && !e.repeat) {
        e.preventDefault();
        lookNearby();
      }
    };
    const up = (e: KeyboardEvent) => pressed.current.delete(e.key);
    const clear = () => pressed.current.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);

  // The frame loop writes positions straight to the DOM, so React does not re-render every frame.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      let input = { x: joy.current.x, y: joy.current.y };
      for (const k of pressed.current) {
        const v = KEY_VEC[k];
        input = { x: input.x + v.x, y: input.y + v.y };
      }
      if (frozen.current) input = { x: 0, y: 0 };
      const before = posRef.current;
      const next = stepPosition(before, input, dt, blockersRef.current);
      const moved = next.x !== before.x || next.y !== before.y;
      if (moved && !movedOnce.current) {
        movedOnce.current = true;
        onMovedRef.current();
      }
      posRef.current = next;
      if (playerRef.current) {
        playerRef.current.style.left = `${next.x}%`;
        playerRef.current.style.top = `${next.y}%`;
      }
      if (!reduced) {
        if (farRef.current) farRef.current.style.transform = `translate3d(${(50 - next.x) * 0.06}%, 0, 0)`;
        if (nearRef.current) nearRef.current.style.transform = `translate3d(${(50 - next.x) * 0.14}%, 0, 0)`;
      }
      const near = nearestWithin(next, scene.items);
      const id = near ? near.id : null;
      if (id !== nearIdRef.current) {
        nearIdRef.current = id;
        setNearId(id);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [scene, reduced]);

  useEffect(() => () => {
    if (hintTimer.current) window.clearTimeout(hintTimer.current);
  }, []);

  const closeCard = () => {
    frozen.current = false;
    setCard(null);
  };

  const lines = useMemo(() => {
    if (!scene.constellation) return [];
    const byId = new Map(scene.items.map((i) => [i.id, i] as const));
    const out: Array<[UniverseItem, UniverseItem]> = [];
    for (let i = 0; i < CONSTELLATION_ORDER.length - 1; i++) {
      const a = byId.get(CONSTELLATION_ORDER[i]);
      const b = byId.get(CONSTELLATION_ORDER[i + 1]);
      if (a && b && found.includes(a.id) && found.includes(b.id)) out.push([a, b]);
    }
    return out;
  }, [scene, found]);

  const tone = world === "beginning" ? (isNightHour() ? "uni-tone-dusk" : "uni-tone-dawn") : `uni-tone-${def.tone}`;

  return (
    <div className={`uni-root relative flex min-h-0 flex-1 flex-col overflow-hidden ${tone}`}>
      <div className="relative min-h-0 flex-1 overflow-hidden" role="region" aria-label={`${def.name}. Walk with the joystick or arrow keys. Press Look near a glowing thing.`}>
        <div ref={farRef} className="pointer-events-none absolute inset-[-8%]" aria-hidden="true">
          {STARS.map((s, i) => (
            <span key={i} className={`uni-star absolute rounded-full bg-[#FFF8EC] ${reduced ? "" : "uni-twinkle"}`} style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.size, height: s.size, animationDelay: `${s.d}s` }} />
          ))}
          {world === "beginning" && (
            <>
              <span className={`uni-cloud absolute h-6 w-28 rounded-full bg-[#F4D9E1]/25 blur-[2px] ${reduced ? "" : "uni-drift"}`} style={{ left: "6%", top: "14%" }} />
              <span className={`uni-cloud absolute h-5 w-20 rounded-full bg-[#C9A8F0]/20 blur-[2px] ${reduced ? "" : "uni-drift-slow"}`} style={{ left: "58%", top: "26%" }} />
            </>
          )}
          {scene.petals &&
            Array.from({ length: 7 }, (_, i) => (
              <span key={i} className={`uni-petal absolute h-2.5 w-2 rounded-[60%_0] bg-[#F4B6C8]/80 ${reduced ? "" : "uni-fall"}`} style={{ left: `${8 + i * 13}%`, top: "-6%", animationDelay: `${i * 1.3}s`, animationDuration: `${8 + (i % 3)}s` }} />
            ))}
        </div>

        {scene.constellation && (
          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {lines.map(([a, b]) => (
              <line key={`${a.id}-${b.id}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#F3E6C8" strokeOpacity="0.55" strokeWidth="0.35" strokeDasharray="1 1" />
            ))}
          </svg>
        )}

        <div ref={nearRef} className="pointer-events-none absolute inset-0" aria-hidden="true">
          {scene.blockers.map((b, i) => (
            <span key={i} className={`uni-blocker absolute ${b.kind === "dome" ? "rounded-t-full" : b.kind === "hill" ? "rounded-t-[40%]" : "rounded-[30%]"}`} style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%` }} />
          ))}
        </div>

        {scene.items.map((it) => {
          const isFound = found.includes(it.id);
          const isNear = nearId === it.id;
          return (
            <button
              key={it.id}
              type="button"
              onClick={() => {
                const near = nearestWithin(posRef.current, [it]);
                if (near) look(it);
                else flash("Walk a little closer to see it.");
              }}
              aria-label={`${it.title}${isFound ? ", kept in your journal" : ", not found yet"}`}
              className="absolute grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center"
              style={{ left: `${it.x}%`, top: `${it.y}%` }}
            >
              <span className={`block rounded-full ${isFound ? "uni-lit bg-[#F3E6C8]" : "bg-[#C9A8F0]/70"} ${isNear ? "scale-125" : ""} transition-transform`} style={{ width: isFound ? 12 : 9, height: isFound ? 12 : 9 }} />
            </button>
          );
        })}

        <div
          ref={playerRef}
          className="uni-player pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${scene.start.x}%`, top: `${scene.start.y}%` }}
          aria-hidden="true"
        >
          <span className={`block h-5 w-5 rounded-full bg-[#FFF8EC] shadow-[0_0_14px_6px_rgba(243,230,200,0.55)] ${reduced ? "" : "uni-bob"}`} />
        </div>

        <button type="button" onClick={onLeave} aria-label={`Leave ${def.name}`} className="absolute left-3 top-3 z-20 rounded-full bg-[#14101E]/70 px-3 py-1.5 font-vt text-[16px] text-[#F6EEDC] transition active:scale-95">
          Map
        </button>
        <p className="pointer-events-none absolute left-0 right-0 top-3 z-20 text-center font-vt text-[16px] text-[#F6EEDC]/90" aria-live="polite">
          {hint || def.mood}
        </p>

        {card && (
          <div role="dialog" aria-label={card.item.title} className="uni-card absolute inset-x-3 bottom-3 z-30 rounded-[18px] border border-[#F3E6C8]/40 bg-[#14101E]/92 p-4 text-[#FFF8EC] shadow-[0_12px_36px_rgba(0,0,0,0.5)]">
            <div className="flex items-center justify-between gap-2">
              <p className="font-pixel text-[9px] tracking-widest text-[#F3E6C8]">{card.isNew ? "KEPT IN YOUR JOURNAL" : "FROM YOUR JOURNAL"}</p>
              <button type="button" onClick={closeCard} aria-label="Close" className="grid h-7 w-7 place-items-center rounded-full bg-white/10"><X size={14} /></button>
            </div>
            <p className="mt-2 font-vt text-[14px] text-[#C9A8F0]">{card.item.title}</p>
            <p className="mt-1 font-hand text-[20px] leading-snug">{card.item.text}</p>
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center justify-between gap-3 px-4 pb-4 pt-2">
        <Joystick onChange={(v) => { joy.current = v; }} />
        <button
          type="button"
          onClick={() => (card ? closeCard() : lookNearby())}
          aria-label={card ? "Continue walking" : nearId ? "Look at what glows" : "Look (walk closer first)"}
          className={`grid h-16 w-16 place-items-center rounded-full border-2 font-vt text-[17px] transition active:scale-90 ${nearId || card ? "border-[#F3E6C8] bg-[#8A64B8] text-white shadow-[0_0_18px_rgba(243,230,200,0.4)]" : "border-[#C9A8F0]/40 bg-[#1A1230]/70 text-[#C9A8F0]"}`}
        >
          {card ? "OK" : "Look"}
        </button>
      </div>
    </div>
  );
}

export function isNightHour(h: number = new Date().getHours()) {
  return h >= 18 || h < 6;
}
