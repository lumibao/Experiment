import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X, Calendar, Crown, Swords, Heart, RotateCcw, Flame, Check } from "lucide-react";
import { MemoryViewItem } from "../types";
import { PixelHeart } from "../components/PixelArt";
import { sound } from "../sound";
import { SEED_PHOTOS, loadCompetition, saveCompetition, CompetitionState } from "../gallerySeed";

interface MemoriesAppProps {
  onBack: () => void;
  onCountChange: (count: number) => void;
}

type Mode = "gallery" | "competition";

/**
 * The ten photos bundled with the app (public/assets/images/photo-01 … photo-10).
 * Nothing is uploaded, stored, or generated. Images keep their own aspect ratio.
 */
const PHOTOS: MemoryViewItem[] = SEED_PHOTOS.map((s) => ({
  id: s.id,
  name: s.file,
  url: `${import.meta.env.BASE_URL}assets/images/${s.file}`,
  caption: s.caption,
  date: s.date,
  createdAt: 0,
  builtin: true,
}));

const SWIPE_PX = 50;

export function MemoriesApp({ onBack, onCountChange }: MemoriesAppProps) {
  const items = PHOTOS;
  const [mode, setMode] = useState<Mode>("gallery");
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});

  const touchStartX = useRef<number | null>(null);

  // Competition
  const [comp, setComp] = useState<CompetitionState>(() => loadCompetition());
  const [pair, setPair] = useState<[MemoryViewItem, MemoryViewItem] | null>(null);
  const [picked, setPicked] = useState<string | "both" | null>(null);

  useEffect(() => {
    onCountChange(items.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Viewer keyboard support
  useEffect(() => {
    if (viewerIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setViewerIndex(null);
      if (e.key === "ArrowRight") navigateViewer(1);
      if (e.key === "ArrowLeft") navigateViewer(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewerIndex]);

  // Pick a new random pair, avoiding an immediate repeat.
  const pickPair = (pool: MemoryViewItem[], avoid?: [string, string] | null) => {
    if (pool.length < 2) return null;
    for (let tries = 0; tries < 20; tries++) {
      const a = pool[Math.floor(Math.random() * pool.length)];
      const b = pool[Math.floor(Math.random() * pool.length)];
      if (b.id === a.id) continue;
      if (avoid && ((avoid[0] === a.id && avoid[1] === b.id) || (avoid[0] === b.id && avoid[1] === a.id))) continue;
      return [a, b] as [MemoryViewItem, MemoryViewItem];
    }
    return [pool[0], pool[1]] as [MemoryViewItem, MemoryViewItem];
  };

  useEffect(() => {
    if (mode === "competition" && items.length >= 2 && !pair) setPair(pickPair(items, comp.lastPair));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const updateComp = (next: CompetitionState) => {
    setComp(next);
    saveCompetition(next);
  };

  const vote = (winnerId: string | "both") => {
    if (!pair || picked) return;
    sound.unlock();
    const [a, b] = pair;
    let next: CompetitionState;
    if (winnerId === "both") {
      next = {
        ...comp,
        draws: { ...comp.draws, [a.id]: (comp.draws[a.id] ?? 0) + 1, [b.id]: (comp.draws[b.id] ?? 0) + 1 },
        totalRounds: comp.totalRounds + 1,
        lastPair: [a.id, b.id],
      };
    } else {
      const streak = comp.streak + 1;
      next = {
        ...comp,
        wins: { ...comp.wins, [winnerId]: (comp.wins[winnerId] ?? 0) + 1 },
        totalRounds: comp.totalRounds + 1,
        streak,
        bestStreak: Math.max(comp.bestStreak, streak),
        lastPair: [a.id, b.id],
      };
    }
    updateComp(next);
    setPicked(winnerId);
    setTimeout(() => {
      setPicked(null);
      setPair(pickPair(items, next.lastPair));
    }, 1100);
  };

  const resetCompetition = () => {
    sound.tap();
    const fresh: CompetitionState = { wins: {}, draws: {}, totalRounds: 0, lastPair: null, streak: 0, bestStreak: 0 };
    updateComp(fresh);
    setPicked(null);
    setPair(pickPair(items));
  };

  const leaderboard = useMemo(
    () =>
      [...items]
        .map((it) => {
          const w = comp.wins[it.id] ?? 0;
          const d = comp.draws[it.id] ?? 0;
          return { item: it, wins: w, draws: d, score: w + d * 0.5 };
        })
        .sort((x, y) => y.score - x.score || y.wins - x.wins),
    [items, comp]
  );
  const champion = leaderboard.length && leaderboard[0].score > 0 ? leaderboard[0] : null;

  const openViewer = (index: number) => {
    sound.tap();
    setViewerIndex(index);
  };
  const navigateViewer = (dir: -1 | 1) => {
    setViewerIndex((cur) => {
      if (cur === null) return cur;
      sound.tap();
      return (cur + dir + items.length) % items.length;
    });
  };

  const viewerItem = viewerIndex !== null ? items[viewerIndex] : null;

  return (
    <div className="anim-app-open relative flex h-full min-h-0 flex-col bg-gradient-to-b from-[#130D22] via-[#1B1330] to-[#0E0A19]">
      {/* Header */}
      <header className="glass-soft flex shrink-0 items-center justify-between border-x-0 border-t-0 px-3 py-2.5">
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
        <div className="text-center">
          <h2 className="font-pixel text-[9px] tracking-wider text-[#FBF7FE]">MEMORIES</h2>
          <p className="font-vt text-[14px] leading-none text-[#E8B4CB]">
            {items.length} photos kept
          </p>
        </div>
        <span className="w-[62px]" aria-hidden="true" />
      </header>

      {/* Mode toggle */}
      <div className="flex shrink-0 gap-2 px-3 pt-2.5" role="tablist" aria-label="Memories view">
        {(
          [
            { id: "gallery", label: "Gallery", icon: <Heart size={12} /> },
            { id: "competition", label: "Compare", icon: <Swords size={12} /> },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={mode === tab.id}
            onClick={() => {
              sound.tap();
              setMode(tab.id);
            }}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-2xl border px-3 py-2 text-[12px] font-semibold transition active:scale-95 ${
              mode === tab.id
                ? "border-[#E8B4CB]/55 bg-gradient-to-r from-[#5D418A] to-[#8C64AE] text-white shadow-[0_6px_18px_rgba(140,100,174,0.35)]"
                : "border-white/10 bg-white/5 text-[#C6B3D8] hover:bg-white/10"
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
        {mode === "gallery" ? (
          /* ================= GALLERY (columns keep each photo's own shape) ================= */
          <div className="columns-2 gap-2.5">
            {items.map((photo, index) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => openViewer(index)}
                aria-label={`Open photo ${index + 1}: ${photo.caption}`}
                className="anim-photo-in group mb-2.5 block w-full break-inside-avoid overflow-hidden rounded-2xl border border-white/12 bg-[#140D26] text-left shadow-[0_8px_22px_rgba(4,2,12,0.45)] transition duration-300 hover:-translate-y-0.5 hover:border-[#E8B4CB]/50 active:scale-[0.97]"
                style={{ animationDelay: `${Math.min(index, 9) * 0.07}s` }}
              >
                <div className="relative">
                  {!loaded[photo.id] && <div className="aspect-[3/4] w-full animate-pulse bg-[#241A3D]" />}
                  <img
                    src={photo.url}
                    alt={photo.caption}
                    loading="lazy"
                    decoding="async"
                    onLoad={() => setLoaded((prev) => ({ ...prev, [photo.id]: true }))}
                    className={`block h-auto w-full transition duration-500 group-hover:scale-[1.02] ${loaded[photo.id] ? "opacity-100" : "absolute inset-0 opacity-0"}`}
                  />
                  <span className="absolute left-1.5 top-1.5 rounded-full bg-black/55 px-1.5 py-0.5 font-vt text-[12px] text-[#F3E6C8] backdrop-blur">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>
                <div className="px-2.5 pb-2 pt-1.5">
                  <p className="font-hand line-clamp-2 text-[15px] leading-tight text-[#FBF7FE]">{photo.caption}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-[9.5px] text-[#A992D2]">
                    <Calendar size={9} />
                    <span>{formatDateNice(photo.date)}</span>
                  </p>
                </div>
              </button>
            ))}
          </div>
        ) : (
          /* ================= COMPARE ================= */
          <div className="space-y-4 pb-4">
            <div className="glass-panel flex items-center justify-between rounded-2xl px-3 py-2 text-[11px] text-[#D3C2EE]">
              <span className="flex items-center gap-1">
                <Swords size={12} className="text-[#E8B4CB]" /> Round {comp.totalRounds + 1}
              </span>
              <span className="flex items-center gap-1">
                <Flame size={12} className="text-[#F3E6C8]" /> Streak {comp.streak} · Best {comp.bestStreak}
              </span>
              <button
                type="button"
                onClick={resetCompetition}
                aria-label="Reset competition scores"
                className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[10px] hover:bg-white/20"
              >
                <RotateCcw size={11} /> Reset
              </button>
            </div>

            <div className="text-center">
              <p className="font-hand text-[26px] leading-tight text-[#FBF7FE]">they're both good… so pick one ♡</p>
              <p className="font-vt text-[15px] text-[#C6B3D8]">tap the photo you love more — or say both good</p>
            </div>

            {pair && (
              <div className="relative space-y-3">
                {pair.map((photo, i) => {
                  const w = comp.wins[photo.id] ?? 0;
                  const d = comp.draws[photo.id] ?? 0;
                  const isWinner = picked === photo.id;
                  const isLoser = picked !== null && picked !== "both" && picked !== photo.id;
                  return (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => vote(photo.id)}
                      disabled={!!picked}
                      aria-label={`Vote for photo: ${photo.caption}`}
                      className={`glass-panel group relative w-full overflow-hidden rounded-3xl p-2 text-left transition active:scale-[0.98] ${
                        isWinner
                          ? "border-[#F3E6C8] shadow-[0_0_28px_rgba(243,230,200,0.45)]"
                          : isLoser
                          ? "opacity-45"
                          : "hover:border-[#E8B4CB]"
                      }`}
                    >
                      <div className="relative w-full overflow-hidden rounded-2xl bg-[#0B0814]">
                        <img src={photo.url} alt={photo.caption} className="block h-auto max-h-[52vh] w-full object-contain" />
                        <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 font-vt text-[14px] text-[#F3E6C8] backdrop-blur">
                          🏆 {w} wins
                        </span>
                        {isWinner && (
                          <span className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-[#F3E6C8] text-[#24153B]">
                            <Check size={16} />
                          </span>
                        )}
                      </div>
                      <p className="font-hand px-1 pt-2 text-[20px] leading-tight text-[#FBF7FE]">{photo.caption}</p>
                      <p className="px-1 pb-1 text-[10px] text-[#A992D2]">
                        {formatDateNice(photo.date)} · {d} both-good
                      </p>
                      {i === 0 && (
                        <span className="absolute left-1/2 top-full z-10 grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-[#170F26] bg-gradient-to-br from-[#E8B4CB] to-[#A992D2] font-pixel text-[9px] text-[#140C24] shadow">
                          VS
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => vote("both")}
              disabled={!!picked}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[#E8B4CB]/50 bg-[#2A1D45]/70 py-3 text-[13px] font-semibold text-[#F2C6DC] transition hover:bg-[#3A2961] disabled:opacity-50"
            >
              <Heart size={15} className="text-[#E8B4CB]" fill="#E8B4CB" /> Both good — give them both a point
            </button>

            <div className="glass-panel rounded-3xl p-3">
              <h3 className="flex items-center gap-2 font-pixel text-[8px] tracking-widest text-[#F3E6C8]">
                <Crown size={13} /> LEADERBOARD
              </h3>
              <div className="mt-2 space-y-1.5">
                {leaderboard.map(({ item, wins, draws, score }, idx) => (
                  <div
                    key={item.id}
                    className={`flex items-center gap-2.5 rounded-2xl px-2.5 py-2 ${
                      idx === 0 && score > 0 ? "border border-[#F3E6C8]/50 bg-[#3A2A14]/60" : "bg-white/5"
                    }`}
                  >
                    <span className="w-6 text-center font-vt text-[18px] text-[#C6B3D8]">
                      {idx === 0 && score > 0 ? "👑" : `${idx + 1}`}
                    </span>
                    <img src={item.url} alt="" className="h-9 w-9 shrink-0 rounded-lg object-cover" />
                    <span className="min-w-0 flex-1">
                      <span className="font-hand block truncate text-[18px] leading-tight text-[#FBF7FE]">{item.caption}</span>
                      <span className="text-[10px] text-[#A992D2]">
                        {wins} wins · {draws} both-good
                      </span>
                    </span>
                    <span className="font-vt text-[16px] text-[#F3E6C8]">{score.toFixed(1)} pts</span>
                  </div>
                ))}
              </div>
              {champion && (
                <p className="font-hand mt-2 text-center text-[19px] text-[#F3E6C8]">
                  current champion: “{champion.item.caption}” ♡
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Full-screen viewer */}
      {viewerItem && viewerIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Photo ${viewerIndex + 1} of ${items.length}`}
          className="anim-viewer-zoom absolute inset-0 z-30 flex flex-col bg-[#05030A]/97 backdrop-blur-sm"
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            const start = touchStartX.current;
            touchStartX.current = null;
            const end = e.changedTouches[0]?.clientX;
            if (start === null || end === undefined) return;
            if (end - start > SWIPE_PX) navigateViewer(-1);
            else if (start - end > SWIPE_PX) navigateViewer(1);
          }}
        >
          <div className="flex shrink-0 items-center justify-between px-3 pb-2 pt-3">
            <span className="font-vt text-[16px] text-[#F3E6C8]">
              {viewerIndex + 1} / {items.length}
            </span>
            <button
              type="button"
              onClick={() => setViewerIndex(null)}
              aria-label="Close photo"
              className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-[#FBF7FE] transition hover:bg-white/20 active:scale-90"
            >
              <X size={18} />
            </button>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center px-2">
            <img
              key={viewerItem.id}
              src={viewerItem.url}
              alt={viewerItem.caption}
              className="anim-photo-in max-h-full max-w-full object-contain"
            />
            <button
              type="button"
              onClick={() => navigateViewer(-1)}
              aria-label="Previous photo"
              className="absolute left-1.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-[#FBF7FE] backdrop-blur transition hover:bg-black/65 active:scale-90"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              onClick={() => navigateViewer(1)}
              aria-label="Next photo"
              className="absolute right-1.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-[#FBF7FE] backdrop-blur transition hover:bg-black/65 active:scale-90"
            >
              <ChevronRight size={20} />
            </button>
          </div>

          <div className="shrink-0 px-5 pb-6 pt-3 text-center">
            <p className="font-hand text-[23px] leading-snug text-[#FBF7FE]">{viewerItem.caption}</p>
            <p className="mt-1 flex items-center justify-center gap-1.5 text-[11px] text-[#C6B3D8]">
              <Calendar size={11} className="text-[#E8B4CB]" />
              <span>{formatDateNice(viewerItem.date)}</span>
              {(comp.wins[viewerItem.id] ?? 0) > 0 && (
                <span className="ml-2 flex items-center gap-1 text-[#F3E6C8]">
                  <PixelHeart size={10} /> {comp.wins[viewerItem.id]} competition wins
                </span>
              )}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function formatDateNice(dateStr: string): string {
  if (!dateStr) return "kept always";
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}
