import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Lock } from "lucide-react";
import { sound } from "../sound";
import { SKY_URLS } from "./sky";
import { ACHIEVEMENT_DEFS, FINAL_EDITION, FINAL_LETTER_LABEL, FINAL_LINE, SCENES, WORLDS, worldById, type UniverseItem, type WorldDef, type WorldId } from "./data";
import { achievements, foundIn, isFinalOpen, loadProgress, markFinalSeen, markFound, markMoved, markSecret, markVisited, nextObjective, saveProgress, UNIVERSE_KEY, worldState, type UniverseProgress } from "./progress";
import { BOOK_PALETTE, BOOK_ROWS, PixelShape } from "./pixelArt";
import { WorldScene, isNightHour } from "./WorldScene";
import type { AppId } from "../types";

type View = { kind: "map" } | { kind: "scene"; world: WorldId } | { kind: "final" };
type Section = "map" | "journal" | "achievements";

const usePrefersReduced = () => {
  const [reduced, setReduced] = useState(() => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true);
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    const on = () => setReduced(mq.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  return reduced;
};

interface UniverseAppProps {
  onBack: () => void;
  /** Opens an existing app on the phone (Memories, Mystery Garden, Documents, Letters). */
  onOpenApp: (id: AppId) => void;
}

/** Our Little Universe: a star map of worlds, explorable scenes, a journal, achievements, and the final page. */
export function UniverseApp({ onBack, onOpenApp }: UniverseAppProps) {
  const [progress, setProgress] = useState<UniverseProgress>(() => loadProgress(localStorage.getItem(UNIVERSE_KEY)));
  const progressRef = useRef(progress);
  const [view, setView] = useState<View>({ kind: "map" });
  const [section, setSection] = useState<Section>("map");
  /** `book` plays the book-opening animation, used on the way into the Library. */
  const [veil, setVeil] = useState<{ name: string; then: () => void; book?: boolean } | null>(null);
  const [notice, setNotice] = useState("");
  const reduced = usePrefersReduced();
  const night = isNightHour();

  const commit = (next: UniverseProgress) => {
    progressRef.current = next;
    setProgress(next);
    saveProgress(next);
  };

  // A short veil between worlds. Reduced motion uses a shorter veil instead of none, so the change still reads.
  useEffect(() => {
    if (!veil) return;
    const t = window.setTimeout(() => {
      const go = veil.then;
      setVeil(null);
      go();
    }, reduced ? 150 : veil.book ? 1300 : 850);
    return () => window.clearTimeout(t);
  }, [veil, reduced]);

  const enterWorld = (w: WorldDef) => {
    const state = worldState(w.id, progressRef.current);
    if (!state.open) {
      sound.lock();
      setNotice(state.reason);
      return;
    }
    sound.tap();
    setNotice("");
    if (w.id === "final") {
      setVeil({ name: w.name, then: () => setView({ kind: "final" }) });
      return;
    }
    commit(markVisited(progressRef.current, w.id));
    if (w.portal) {
      const app = w.portal;
      setVeil({ name: w.name, then: () => onOpenApp(app), book: w.id === "library" });
    } else {
      setVeil({ name: w.name, then: () => setView({ kind: "scene", world: w.id }) });
    }
  };

  const onFind = (item: UniverseItem): boolean => {
    const { progress: next, isNew } = markFound(progressRef.current, item.id);
    if (isNew) commit(next);
    return isNew;
  };

  const onSecret = (id: string): boolean => {
    const { progress: next, isNew } = markSecret(progressRef.current, id);
    if (isNew) commit(next);
    return isNew;
  };

  const onMoved = () => {
    if (!progressRef.current.moved) commit(markMoved(progressRef.current));
  };

  const back = () => {
    if (view.kind !== "map") {
      setView({ kind: "map" });
      return;
    }
    if (section !== "map") {
      setSection("map");
      return;
    }
    onBack();
  };

  const sceneWorld = view.kind === "scene" ? worldById(view.world) : null;
  const scene = sceneWorld && sceneWorld.scene ? SCENES[sceneWorld.id as "beginning" | "observatory"] : null;

  return (
    <div className="uni-root uni-sky relative flex h-full min-h-0 flex-col overflow-hidden text-[#F6EEDC]" style={{ backgroundImage: `url("${night ? SKY_URLS.space : SKY_URLS.dawn}")` }}>
      {view.kind !== "scene" && (
        <header className="flex items-center justify-between px-4 pb-2 pt-3">
          <button type="button" onClick={back} aria-label={view.kind === "map" && section === "map" ? "Back to Home Screen" : "Back"} className="flex items-center gap-1 rounded px-1 font-vt text-[17px] text-[#D3C2EE] transition active:scale-95">
            <ArrowLeft size={17} /> {view.kind === "map" && section === "map" ? "Home" : "Back"}
          </button>
          <h1 className="font-pixel text-[12px] tracking-wide text-[#F3E6C8]">OUR LITTLE UNIVERSE</h1>
          <span className="w-12" />
        </header>
      )}

      {view.kind === "map" && (
        <nav aria-label="Universe sections" className="flex gap-1 px-3 pb-2">
          {(["map", "journal", "achievements"] as Section[]).map((s) => (
            <button key={s} type="button" onClick={() => { sound.tap(); setSection(s); setNotice(""); }} aria-pressed={section === s} className={`rounded-full px-3 py-1 font-vt text-[15px] transition active:scale-95 ${section === s ? "bg-[#8A64B8] text-white" : "bg-white/10 text-[#D3C2EE]"}`}>
              {s === "map" ? "Map" : s === "journal" ? "Journal" : "Achievements"}
            </button>
          ))}
        </nav>
      )}

      {view.kind === "scene" && scene && sceneWorld && (
        <WorldScene
          world={sceneWorld.id}
          scene={scene}
          found={progress.found}
          secrets={progress.secrets}
          onSecret={onSecret}
          reduced={reduced}
          onFind={onFind}
          onMoved={onMoved}
          onLeave={() => setView({ kind: "map" })}
        />
      )}

      {view.kind === "final" && (
        <FinalWorld
          progress={progress}
          reduced={reduced}
          onSeen={() => {
            if (!progressRef.current.finalSeen) commit(markFinalSeen(progressRef.current));
          }}
          onLetter={() => onOpenApp("letters")}
          onBack={() => setView({ kind: "map" })}
        />
      )}

      {view.kind === "map" && section === "map" && (
        <MapView progress={progress} onOpen={enterWorld} notice={notice} />
      )}
      {view.kind === "map" && section === "journal" && <JournalView progress={progress} />}
      {view.kind === "map" && section === "achievements" && <AchievementsView progress={progress} />}

      {veil && (
        <div className="uni-veil absolute inset-0 z-50 grid place-items-center bg-[#07050E]" role="status" aria-live="polite">
          <div className="text-center">
            {veil.book && (
              <PixelShape rows={BOOK_ROWS} palette={BOOK_PALETTE} className="uni-book mx-auto" style={{ width: 210, height: 112 }} />
            )}
            <p className="mt-4 font-pixel text-[12px] tracking-widest text-[#F3E6C8]">ENTERING</p>
            <p className="mt-3 px-6 font-vt text-[28px] leading-tight text-[#FFF8EC]">{veil.name}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function MapView({ progress, onOpen, notice }: { progress: UniverseProgress; onOpen: (w: WorldDef) => void; notice: string }) {
  return (
    <div className="relative min-h-0 flex-1 overflow-hidden">
      <p className="relative z-10 px-4 pt-1 text-center font-vt text-[17px] text-[#F3E6C8]" aria-live="polite">{nextObjective(progress)}</p>
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {WORLDS.flatMap((w) =>
          w.needs.map((n) => {
            const from = worldById(n);
            const lit = progress.visited.includes(n) && worldState(w.id, progress).open;
            return (
              <line key={`${n}-${w.id}`} x1={from.map.x} y1={from.map.y} x2={w.map.x} y2={w.map.y} stroke={lit ? "#F3E6C8" : "#C9A8F0"} strokeOpacity={lit ? 0.7 : 0.25} strokeWidth="0.4" strokeDasharray={lit ? undefined : "1.2 1.2"} />
            );
          })
        )}
      </svg>
      {WORLDS.map((w) => {
        const state = worldState(w.id, progress);
        const visited = progress.visited.includes(w.id);
        const label = state.open ? (visited ? "visited" : "open") : "locked";
        return (
          <button
            key={w.id}
            type="button"
            onClick={() => onOpen(w)}
            aria-label={`${w.no} ${w.name}, ${label}`}
            className="absolute flex w-[104px] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5 transition active:scale-95"
            style={{ left: `${w.map.x}%`, top: `${w.map.y}%` }}
          >
            <span className={`uni-frame grid h-12 w-12 place-items-center font-vt text-[18px] ${state.open ? "bg-[#8A64B8] text-white" : "bg-[#14101E]/85 text-[#C9A8F0]/70"}`}>
              {state.open ? w.no : <Lock size={16} />}
            </span>
            <span className={`text-center font-vt text-[15px] leading-tight ${state.open ? "text-[#FFF8EC]" : "text-[#C9A8F0]/70"}`}>{w.name}</span>
            {visited && <span className="font-vt text-[13px] text-[#F3E6C8]">visited</span>}
          </button>
        );
      })}
      <div className="uni-frame absolute inset-x-3 bottom-3 bg-[#14101E] p-3 text-[15px] leading-snug" role="status" aria-live="polite">
        {notice || `Found ${progress.found.length} of 9 memories. Open a world to explore it.`}
      </div>
    </div>
  );
}

function JournalView({ progress }: { progress: UniverseProgress }) {
  const groups: Array<{ title: string; world: "beginning" | "observatory" }> = [
    { title: "The Beginning", world: "beginning" },
    { title: "The Celestial Observatory", world: "observatory" },
  ];
  const total = progress.found.length;
  return (
    <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-6">
      <p className="pb-3 font-vt text-[17px] text-[#D3C2EE]">{total} of 9 kept in your journal.</p>
      {groups.map((g) => (
        <section key={g.world} aria-label={g.title} className="mb-4">
          <h2 className="pb-2 font-vt text-[20px] text-[#F3E6C8]">{g.title}</h2>
          <ul className="space-y-2">
            {foundIn(progress, g.world).map(({ item, found }) => (
              <li key={item.id} className={`border-2 p-3 ${found ? "border-[#C9A8F0]/35 bg-white/[0.05]" : "border-dashed border-white/15"}`}>
                <p className="font-vt text-[15px] text-[#C9A8F0]">{item.title}</p>
                {found ? <p className="mt-1 font-hand text-[19px] leading-snug">{item.text}</p> : <p className="mt-1 text-[14px] text-[#D3C2EE]/70">Not found yet.</p>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function AchievementsView({ progress }: { progress: UniverseProgress }) {
  const list = achievements(progress);
  const done = list.filter((a) => a.done).length;
  return (
    <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-6">
      <p className="pb-3 font-vt text-[17px] text-[#D3C2EE]">{done} of {ACHIEVEMENT_DEFS.length} earned.</p>
      <ul className="space-y-2">
        {list.map((a) => (
          <li key={a.id} className={`flex items-start gap-3 border-2 p-3 ${a.done ? "border-[#F3E6C8]/40 bg-white/[0.06]" : "border-white/10 opacity-70"}`}>
            <span aria-hidden="true" className={`mt-1 grid h-5 w-5 shrink-0 place-items-center border-2 ${a.done ? "border-[#F3E6C8] bg-[#F3E6C8] text-[#14101E]" : "border-[#C9A8F0]/50"}`}>{a.done ? "✓" : ""}</span>
            <span className="min-w-0">
              <span className="block font-vt text-[17px] text-[#FFF8EC]">{a.title}</span>
              <span className="block text-[14px] leading-snug text-[#D3C2EE]">{a.detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FinalWorld({ progress, reduced, onSeen, onLetter, onBack }: { progress: UniverseProgress; reduced: boolean; onSeen: () => void; onLetter: () => void; onBack: () => void }) {
  const open = isFinalOpen(progress);
  useEffect(() => {
    if (open) onSeen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const w = worldById("final");
  if (!open) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
        <Lock size={22} className="text-[#C9A8F0]" />
        <p className="font-vt text-[22px]">{w.name}</p>
        <p className="text-[15px] leading-snug text-[#D3C2EE]">{worldState("final", progress).reason}</p>
        <button type="button" onClick={onBack} className="uni-frame bg-[#2B1B4A] px-4 py-2 font-vt text-[17px]">Back to the map</button>
      </div>
    );
  }
  const stage = (delay: number) => (reduced ? undefined : { animationDelay: `${delay}ms` });
  return (
    <div className="uni-sky relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden px-6 text-center" style={{ backgroundImage: `url("${SKY_URLS.aurora}")` }}>
      <p className="uni-reveal font-pixel text-[12px] tracking-[0.2em] text-[#F3E6C8]" style={stage(200)}>THE LAST PAGE</p>
      <p className="uni-reveal mt-6 font-vt text-[26px] leading-tight text-[#FFF8EC]" style={stage(900)}>{FINAL_EDITION}</p>
      <p className="uni-reveal mt-6 font-hand text-[24px] leading-snug text-[#F3E6C8]" style={stage(1800)}>{FINAL_LINE}</p>
      <p className="uni-reveal mt-4 text-[14px] text-[#D3C2EE]" style={stage(2600)}>You found {progress.found.length} of 9 memories.</p>
      <button type="button" onClick={onLetter} className="uni-reveal uni-frame mt-8 bg-[#8A64B8] px-6 py-2.5 font-vt text-[19px] text-white transition active:scale-95" style={stage(3300)}>
        {FINAL_LETTER_LABEL}
      </button>
      <button type="button" onClick={onBack} className="uni-reveal mt-3 font-vt text-[16px] text-[#D3C2EE] underline-offset-4 hover:underline" style={stage(3600)}>
        Back to the map
      </button>
    </div>
  );
}
