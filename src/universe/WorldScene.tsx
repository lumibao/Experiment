import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { sound } from "../sound";
import { CONSTELLATION_ORDER, SECRET_SPOTS, worldById, type SceneDef, type UniverseItem, type WorldId } from "./data";
import { Joystick } from "./Joystick";
import { nearestWithin, stepPosition, type Box, type Vec } from "./movement";
import {
  BLOCK_PALETTE,
  CLOUD_PALETTE,
  discRows,
  CLOUD_ROWS,
  LANTERN_PALETTE_FOUND,
  LANTERN_PALETTE_NEW,
  LANTERN_ROWS,
  PLAYER_PALETTE,
  PLAYER_ROWS,
  PixelShape,
  STAR_PALETTE_FOUND,
  STAR_PALETTE_NEW,
  STAR_ROWS,
  blockRows,
} from "./pixelArt";
import { SKY_FOR_TONE, SKY_URLS, type SkyName } from "./sky";
import { Weather, type Weather as WeatherKind } from "./weather";

const KEY_VEC: Record<string, Vec> = {
  ArrowLeft: { x: -1, y: 0 }, a: { x: -1, y: 0 }, A: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 }, d: { x: 1, y: 0 }, D: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 }, w: { x: 0, y: -1 }, W: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 }, s: { x: 0, y: 1 }, S: { x: 0, y: 1 },
};
const LOOK_KEYS = new Set(["e", "E", "Enter", " "]);

/** Fixed star field, so the sky looks the same every time without random shifts on each render. */
const STARS = Array.from({ length: 28 }, (_, i) => {
  const s = Math.sin((i + 1) * 97.13) * 10000;
  const t = Math.sin((i + 1) * 53.7) * 10000;
  return { x: (s - Math.floor(s)) * 100, y: (t - Math.floor(t)) * 100, d: (i % 5) * 0.6, size: i % 4 === 0 ? 3 : 2 };
});
/** The character's size in CSS pixels. Its position is set in pixels too, so moving it never triggers layout. */
const PLAYER_PX = 28;

interface WorldSceneProps {
  world: WorldId;
  scene: SceneDef;
  found: string[];
  /** Hidden spots already found. */
  secrets: string[];
  /** Records a hidden spot. Returns true the first time it is found. */
  onSecret: (id: string) => boolean;
  reduced: boolean;
  /** Records a find. Returns true the first time an item is found. */
  onFind: (item: UniverseItem) => boolean;
  onMoved: () => void;
  onLeave: () => void;
}

/** One explorable world: a character to move, glowing things to look at, and the words they hold. */
export function WorldScene({ world, scene, found, secrets, onSecret, reduced, onFind, onMoved, onLeave }: WorldSceneProps) {
  const def = worldById(world);
  const posRef = useRef<Vec>(scene.start);
  const playerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const sizeRef = useRef({ w: 0, h: 0 });
  const farRef = useRef<HTMLDivElement>(null);
  const nearRef = useRef<HTMLDivElement>(null);
  const pressed = useRef(new Set<string>());
  const joy = useRef<Vec>({ x: 0, y: 0 });
  const frozen = useRef(false);
  const movedOnce = useRef(false);
  const nearIdRef = useRef<string | null>(null);
  const foundRef = useRef(found);
  foundRef.current = found;
  const secretsRef = useRef(secrets);
  secretsRef.current = secrets;
  const onSecretRef = useRef(onSecret);
  onSecretRef.current = onSecret;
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
  // The character moves with a transform in pixels. Percent positions would make the browser
  // lay the page out again on every frame, which is what made movement stutter on phones.
  const placePlayer = (p: Vec) => {
    const el = playerRef.current;
    if (!el) return;
    const { w, h } = sizeRef.current;
    el.style.transform = `translate3d(${(p.x / 100) * w - PLAYER_PX / 2}px, ${(p.y / 100) * h - PLAYER_PX / 2}px, 0)`;
  };

  useEffect(() => {
    const el = sceneRef.current;
    if (!el) return;
    const measure = () => {
      sizeRef.current = { w: el.clientWidth, h: el.clientHeight };
      placePlayer(posRef.current);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);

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
      placePlayer(next);
      for (const spot of SECRET_SPOTS) {
        if (spot.world !== world || secretsRef.current.includes(spot.id)) continue;
        if (Math.hypot(next.x - spot.x, next.y - spot.y) < spot.radius) {
          if (onSecretRef.current(spot.id)) flash("Something glints in the grass.");
        }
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

  const skyKey: SkyName = world === "beginning" ? (isNightHour() ? "dusk" : "dawn") : (SKY_FOR_TONE[def.tone] ?? "dawn");
  const sky = { backgroundImage: `url("${SKY_URLS[skyKey]}")` };
  const isObservatory = scene.constellation;
  const night = isNightHour();
  const weather: WeatherKind = isObservatory ? "meteors" : night ? "fireflies" : "petals";
  const sunOrMoon = night ? "moon" : "sun";

  return (
    <div className="uni-root uni-sky relative flex min-h-0 flex-1 flex-col overflow-hidden" style={sky}>
      <div ref={sceneRef} className="uni-scene relative min-h-0 flex-1 overflow-hidden" role="region" aria-label={`${def.name}. Walk with the joystick or arrow keys. Press Look near a glowing thing.`}>
        <div ref={farRef} className="uni-layer pointer-events-none absolute inset-[-8%]" aria-hidden="true">
          {STARS.map((s, i) => (
            <span key={i} className={`uni-star absolute bg-[#FFF8EC] ${reduced ? "" : "uni-twinkle"}`} style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.size, height: s.size, animationDelay: `${s.d}s` }} />
          ))}
          {(world === "beginning" || isObservatory) && (
            <PixelShape
              rows={discRows(4)}
              palette={sunOrMoon === "sun" && !isObservatory ? SUN_PALETTE : MOON_PALETTE}
              className="absolute"
              style={{ left: isObservatory ? "10%" : "82%", top: isObservatory ? "9%" : "30%", width: 36, height: 36 }}
            />
          )}
          {world === "beginning" && (
            <>
              <PixelShape rows={CLOUD_ROWS} palette={CLOUD_PALETTE} className={`uni-cloud absolute ${reduced ? "" : "uni-drift"}`} style={{ left: "6%", top: "14%", width: 112, height: 28 }} />
              <PixelShape rows={CLOUD_ROWS} palette={CLOUD_PALETTE} className={`uni-cloud absolute ${reduced ? "" : "uni-drift-slow"}`} style={{ left: "58%", top: "26%", width: 84, height: 22 }} />
            </>
          )}
          <Weather kind={weather} reduced={reduced} />
        </div>

        {scene.constellation && (
          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {lines.map(([a, b]) => (
              <line key={`${a.id}-${b.id}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#F3E6C8" strokeOpacity="0.55" strokeWidth="0.35" strokeDasharray="1 1" />
            ))}
          </svg>
        )}

        {SECRET_SPOTS.filter((sp) => sp.world === world && secrets.includes(sp.id)).map((sp) => (
          <PixelShape key={sp.id} rows={STAR_ROWS} palette={STAR_PALETTE_FOUND} className={`pointer-events-none absolute ${reduced ? "" : "uni-twinkle"}`} style={{ left: `${sp.x}%`, top: `${sp.y}%`, width: 16, height: 16, transform: "translate(-50%, -50%)" }} />
        ))}
        <div ref={nearRef} className="uni-layer pointer-events-none absolute inset-0" aria-hidden="true">
          {scene.blockers.map((b, i) => (
            <PixelShape key={i} rows={blockRows(b.kind)} palette={BLOCK_PALETTE} className="uni-blocker absolute" style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%` }} />
          ))}
        </div>

        {scene.items.map((it) => {
          const isFound = found.includes(it.id);
          const isNear = nearId === it.id;
          const rows = isObservatory ? STAR_ROWS : LANTERN_ROWS;
          const palette = isObservatory ? (isFound ? STAR_PALETTE_FOUND : STAR_PALETTE_NEW) : isFound ? LANTERN_PALETTE_FOUND : LANTERN_PALETTE_NEW;
          const spriteSize = isObservatory ? 24 : 22;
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
              {isFound && <span className="uni-halo absolute h-7 w-7 bg-[#F3E6C8]/35" aria-hidden="true" />}
              <span className={`relative block ${isNear ? "uni-near" : ""}`} style={{ width: spriteSize, height: spriteSize }}>
                <PixelShape rows={rows} palette={palette} className="h-full w-full" />
              </span>
            </button>
          );
        })}

        <div
          ref={playerRef}
          className="uni-player pointer-events-none absolute left-0 top-0 z-10"
          style={{ width: PLAYER_PX, height: PLAYER_PX }}
          aria-hidden="true"
        >
          <span className={`block h-full w-full ${reduced ? "" : "uni-bob"}`}>
            <PixelShape rows={PLAYER_ROWS} palette={PLAYER_PALETTE} className="h-full w-full" />
          </span>
        </div>

        <button type="button" onClick={onLeave} aria-label={`Leave ${def.name}`} className="uni-frame absolute left-3 top-3 z-20 bg-[#14101E]/85 px-3 py-1.5 font-vt text-[17px] text-[#F6EEDC] transition active:scale-95">
          Map
        </button>
        <p className="pointer-events-none absolute left-0 right-0 top-3 z-20 text-center font-vt text-[17px] text-[#F6EEDC]" aria-live="polite">
          {hint || def.mood}
        </p>

        {card && (
          <div role="dialog" aria-label={card.item.title} className="uni-card uni-frame absolute inset-x-3 bottom-3 z-30 bg-[#14101E] p-4 text-[#FFF8EC]">
            <div className="flex items-center justify-between gap-2">
              <p className="font-pixel text-[12px] tracking-widest text-[#F3E6C8]">{card.isNew ? "KEPT IN YOUR JOURNAL" : "FROM YOUR JOURNAL"}</p>
              <button type="button" onClick={closeCard} aria-label="Close" className="uni-frame grid h-8 w-8 place-items-center bg-[#2B1B4A]"><X size={16} /></button>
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
          className={`uni-frame grid h-16 w-16 place-items-center font-vt text-[18px] transition active:scale-90 ${nearId || card ? "bg-[#8A64B8] text-white" : "bg-[#1A1230]/80 text-[#C9A8F0]"}`}
        >
          {card ? "OK" : "Look"}
        </button>
      </div>
    </div>
  );
}

const SUN_PALETTE = { C: "#FFD48A" };
const MOON_PALETTE = { C: "#F3E6C8" };

export function isNightHour(h: number = new Date().getHours()) {
  return h >= 18 || h < 6;
}
