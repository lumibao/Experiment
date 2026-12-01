import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft, ChevronRight, ImagePlus, Loader2, Pencil, Trash2, X, Check,
  Calendar, AlertCircle, Trophy, Crown, Swords, Heart, RotateCcw, Flame, Sparkles,
} from "lucide-react";
import { MemoryViewItem } from "../types";
import { deleteMemory, getAllMemories, saveMemory, updateMemoryMeta } from "../storage";
import { PixelMemoriesIcon, PixelStar, PixelHeart } from "../components/PixelArt";
import { sound } from "../sound";
import { SEED_PHOTOS, loadCompetition, saveCompetition, CompetitionState } from "../gallerySeed";

interface MemoriesAppProps { onBack: () => void; onCountChange: (count: number) => void; }
interface PendingUpload { file: File; previewUrl: string; caption: string; date: string; }

type Mode = "gallery" | "competition";

function checkImage(url: string): Promise<boolean> {
  return new Promise((res) => { const img = new Image(); img.onload = () => res(true); img.onerror = () => res(false); img.src = url; });
}

export function MemoriesApp({ onBack, onCountChange }: MemoriesAppProps) {
  const [items, setItems] = useState<MemoryViewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("gallery");

  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [editingViewer, setEditingViewer] = useState(false);
  const [editCaption, setEditCaption] = useState("");
  const [editDate, setEditDate] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [pendingUploads, setPendingUploads] = useState<PendingUpload[]>([]);

  // Competition
  const [comp, setComp] = useState<CompetitionState>(() => loadCompetition());
  const [pair, setPair] = useState<[MemoryViewItem, MemoryViewItem] | null>(null);
  const [picked, setPicked] = useState<string | "both" | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeUrlsRef = useRef<string[]>([]);

  const revokeActiveUrls = () => { activeUrlsRef.current.forEach((u) => URL.revokeObjectURL(u)); activeUrlsRef.current = []; };

  const loadMemories = async () => {
    try {
      setLoading(true); setError(null);
      // 1) Built-in photos from public/assets/images/ (photo-01.jpg … photo-10.jpg)
      const builtinChecks = await Promise.all(SEED_PHOTOS.map(async (s) => {
        const url = `${import.meta.env.BASE_URL}assets/images/${s.file}`;
        const ok = await checkImage(url);
        return ok ? { id: s.id, name: s.file, url, caption: s.caption, date: s.date, createdAt: 0, builtin: true } as MemoryViewItem : null;
      }));
      const builtins = builtinChecks.filter(Boolean) as MemoryViewItem[];
      // 2) Uploaded photos from IndexedDB
      const records = await getAllMemories();
      revokeActiveUrls();
      const uploaded: MemoryViewItem[] = records.map((rec) => {
        const url = URL.createObjectURL(rec.blob); activeUrlsRef.current.push(url);
        return { id: rec.id, name: rec.name, url, caption: rec.caption, date: rec.date, createdAt: rec.createdAt };
      });
      const all = [...builtins, ...uploaded];
      setItems(all); onCountChange(all.length);
    } catch { setError("Could not read saved memories from local storage."); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadMemories(); return () => revokeActiveUrls(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pick a new random pair (avoid repeating the same pair twice in a row)
  const pickPair = (pool: MemoryViewItem[], avoid?: [string, string] | null) => {
    if (pool.length < 2) return null;
    for (let tries = 0; tries < 20; tries++) {
      const a = pool[Math.floor(Math.random() * pool.length)];
      let b = pool[Math.floor(Math.random() * pool.length)];
      if (b.id === a.id) continue;
      if (avoid && ((avoid[0] === a.id && avoid[1] === b.id) || (avoid[0] === b.id && avoid[1] === a.id))) continue;
      return [a, b] as [MemoryViewItem, MemoryViewItem];
    }
    const [a, b] = pool; return [a, b] as [MemoryViewItem, MemoryViewItem];
  };

  useEffect(() => {
    if (mode === "competition" && items.length >= 2 && !pair) {
      setPair(pickPair(items, comp.lastPair));
    }
    if (items.length < 2) setPair(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, items.length]);

  const updateComp = (next: CompetitionState) => { setComp(next); saveCompetition(next); };

  const vote = (winnerId: string | "both") => {
    if (!pair || picked) return;
    sound.unlock();
    const [a, b] = pair;
    let next: CompetitionState;
    if (winnerId === "both") {
      next = { ...comp, draws: { ...comp.draws, [a.id]: (comp.draws[a.id] ?? 0) + 1, [b.id]: (comp.draws[b.id] ?? 0) + 1 }, totalRounds: comp.totalRounds + 1, lastPair: [a.id, b.id] };
    } else {
      const streak = comp.streak + 1;
      next = { ...comp, wins: { ...comp.wins, [winnerId]: (comp.wins[winnerId] ?? 0) + 1 }, totalRounds: comp.totalRounds + 1, streak, bestStreak: Math.max(comp.bestStreak, streak), lastPair: [a.id, b.id] };
    }
    updateComp(next); setPicked(winnerId);
    setTimeout(() => { setPicked(null); setPair(pickPair(items, next.lastPair)); }, 1100);
  };

  const resetCompetition = () => {
    sound.tap();
    const fresh: CompetitionState = { wins: {}, draws: {}, totalRounds: 0, lastPair: null, streak: 0, bestStreak: 0 };
    updateComp(fresh); setPicked(null); setPair(pickPair(items));
  };

  const leaderboard = useMemo(() => {
    return [...items].map((it) => {
      const w = comp.wins[it.id] ?? 0; const d = comp.draws[it.id] ?? 0;
      const score = w + d * 0.5;
      return { item: it, wins: w, draws: d, score };
    }).sort((x, y) => y.score - x.score || y.wins - x.wins);
  }, [items, comp]);

  const champion = leaderboard.length && leaderboard[0].score > 0 ? leaderboard[0] : null;

  // ---- Upload ----
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files; if (!fileList || fileList.length === 0) return;
    setError(null);
    const todayStr = new Date().toISOString().slice(0, 10);
    const valid: PendingUpload[] = []; let skipped = 0;
    Array.from(fileList).forEach((file) => {
      if (!file.type.startsWith("image/")) { skipped++; return; }
      // Captions start empty: each new photo gets its own caption, never one copied by position.
      valid.push({ file, previewUrl: URL.createObjectURL(file), caption: "", date: todayStr });
    });
    if (skipped > 0) setError(`Skipped ${skipped} unsupported file${skipped > 1 ? "s" : ""}. Please pick image files.`);
    if (valid.length > 0) { sound.tap(); setPendingUploads(valid); }
    e.target.value = "";
  };

  const cancelPending = () => { pendingUploads.forEach((p) => URL.revokeObjectURL(p.previewUrl)); setPendingUploads([]); };

  const commitUploads = async () => {
    if (pendingUploads.length === 0) return;
    setSaving(true); setError(null);
    try {
      const now = Date.now();
      for (let i = 0; i < pendingUploads.length; i++) {
        const p = pendingUploads[i];
        await saveMemory({ id: `mem-${now}-${i}-${Math.random().toString(36).slice(2, 7)}`, name: p.file.name, blob: p.file, mimeType: p.file.type || "image/jpeg", caption: p.caption.trim() || "a favorite moment kept here ♡", date: p.date || new Date().toISOString().slice(0, 10), createdAt: now + i });
      }
      sound.unlock(); cancelPending(); await loadMemories();
    } catch { setError("Could not save photos. Storage might be full."); }
    finally { setSaving(false); }
  };

  const openViewer = (index: number) => { sound.tap(); const item = items[index]; setViewerIndex(index); setEditingViewer(false); setEditCaption(item.caption); setEditDate(item.date); setConfirmDeleteId(null); };
  const navigateViewer = (dir: -1 | 1) => { if (viewerIndex === null || items.length === 0) return; sound.tap(); const nextIdx = (viewerIndex + dir + items.length) % items.length; setViewerIndex(nextIdx); setEditingViewer(false); setEditCaption(items[nextIdx].caption); setEditDate(items[nextIdx].date); setConfirmDeleteId(null); };

  const saveViewerEdit = async () => {
    if (viewerIndex === null) return; const current = items[viewerIndex]; if (current.builtin) return;
    try { setSaving(true); await updateMemoryMeta(current.id, editCaption.trim() || "a favorite moment kept here ♡", editDate); setItems((prev) => prev.map((it) => it.id === current.id ? { ...it, caption: editCaption.trim() || "a favorite moment kept here ♡", date: editDate } : it)); setEditingViewer(false); sound.tap(); }
    catch { setError("Failed to update caption."); } finally { setSaving(false); }
  };

  const handleDelete = async (id: string) => {
    try { setSaving(true); await deleteMemory(id); sound.tap(); setConfirmDeleteId(null); setViewerIndex(null); await loadMemories(); }
    catch { setError("Could not delete photo."); } finally { setSaving(false); }
  };

  const currentViewerItem = viewerIndex !== null ? items[viewerIndex] : null;

  return (
    <div className="anim-app-open relative flex h-full min-h-0 flex-col bg-gradient-to-b from-[#130D22] via-[#1B1330] to-[#0E0A19]">
      <header className="glass-soft flex shrink-0 items-center justify-between border-x-0 border-t-0 px-3 py-2.5">
        <button type="button" onClick={() => { sound.tap(); onBack(); }} aria-label="Back to Home Screen" className="flex items-center gap-1 rounded-xl px-2 py-1.5 text-[12px] font-medium text-[#D3C2EE] transition hover:bg-white/10 active:scale-95">
          <ChevronLeft size={16} /><span>Home</span>
        </button>
        <div className="text-center">
          <h2 className="font-pixel text-[9px] tracking-wider text-[#FBF7FE]">MEMORIES</h2>
          <p className="font-vt text-[14px] leading-none text-[#E8B4CB]">{items.length} {items.length === 1 ? "photo" : "photos"} saved</p>
        </div>
        <button type="button" onClick={() => fileInputRef.current?.click()} aria-label="Upload personal photos" className="flex items-center gap-1.5 rounded-xl border border-[#E8B4CB]/35 bg-[#332252] px-2.5 py-1.5 text-[11px] font-semibold text-[#FBF7FE] transition hover:bg-[#432E6B] active:scale-95">
          <ImagePlus size={14} className="text-[#E8B4CB]" /><span>Add</span>
        </button>
        <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={handleFileSelect} className="hidden" aria-label="Choose photos to upload" />
      </header>

      {/* Mode toggle */}
      <div className="flex shrink-0 gap-2 px-3 pt-2.5">
        <button type="button" onClick={() => { sound.tap(); setMode("gallery"); }} className={`flex flex-1 items-center justify-center gap-1.5 rounded-2xl border px-3 py-2 text-[12px] font-semibold transition ${mode === "gallery" ? "border-[#E8B4CB]/50 bg-[#332252] text-white" : "border-white/10 bg-white/5 text-[#C6B3D8]"}`}>
          <PixelMemoriesIcon size={18} /> Gallery
        </button>
        <button type="button" onClick={() => { sound.tap(); setMode("competition"); }} className={`flex flex-1 items-center justify-center gap-1.5 rounded-2xl border px-3 py-2 text-[12px] font-semibold transition ${mode === "competition" ? "border-[#F3E6C8]/60 bg-gradient-to-r from-[#5D418A] to-[#8C64AE] text-white shadow-[0_6px_20px_rgba(140,100,174,0.35)]" : "border-white/10 bg-white/5 text-[#C6B3D8]"}`}>
          <Trophy size={14} className="text-[#F3E6C8]" /> Both Good — Competition
        </button>
      </div>

      {error && (
        <div className="mx-3 mt-2 flex items-center gap-2 rounded-xl border border-[#E8B4CB]/40 bg-[#3B1E38]/80 px-3 py-2 text-[11px] text-[#FCEBF4]">
          <AlertCircle size={14} className="shrink-0 text-[#E8B4CB]" /><span className="flex-1">{error}</span>
          <button type="button" onClick={() => setError(null)} aria-label="Dismiss error"><X size={13} /></button>
        </div>
      )}

      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
        {loading ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-[#C6B3D8]"><Loader2 size={22} className="animate-spin text-[#E8B4CB]" /><p className="font-vt text-[17px]">opening your album…</p></div>
        ) : mode === "competition" ? (
          /* ================= COMPETITION ================= */
          items.length < 2 ? (
            <div className="flex h-full flex-col items-center justify-center px-4 text-center">
              <div className="glass-panel flex flex-col items-center rounded-3xl p-6">
                <Trophy size={36} className="text-[#F3E6C8]" />
                <h3 className="font-hand mt-2 text-[26px] leading-tight text-[#FBF7FE]">A competition needs at least two</h3>
                <p className="mt-2 max-w-[240px] text-[12px] leading-relaxed text-[#C6B3D8]/90">Add your photos first — drop them in <span className="font-vt text-[15px] text-[#E8B4CB]">public/assets/images/</span> or tap Add and pick them from your phone. Then come back and let them battle.</p>
                <button type="button" onClick={() => setMode("gallery")} className="mt-4 rounded-2xl bg-[#332252] px-5 py-2.5 text-[12px] font-semibold text-white">Go to Gallery</button>
              </div>
            </div>
          ) : (
            <div className="space-y-4 pb-4">
              {/* Stats bar */}
              <div className="glass-panel flex items-center justify-between rounded-2xl px-3 py-2 text-[11px] text-[#D3C2EE]">
                <span className="flex items-center gap-1"><Swords size={12} className="text-[#E8B4CB]" /> Round {comp.totalRounds + 1}</span>
                <span className="flex items-center gap-1"><Flame size={12} className="text-[#F3E6C8]" /> Streak {comp.streak} · Best {comp.bestStreak}</span>
                <button type="button" onClick={resetCompetition} aria-label="Reset competition scores" className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[10px] hover:bg-white/20"><RotateCcw size={11} /> Reset</button>
              </div>

              <div className="text-center">
                <p className="font-hand text-[26px] leading-tight text-[#FBF7FE]">they're both good… so pick one ♡</p>
                <p className="font-vt text-[15px] text-[#C6B3D8]">tap the photo you love more — or say both good</p>
              </div>

              {pair && (
                <div className="relative space-y-3">
                  {pair.map((photo, i) => {
                    const w = comp.wins[photo.id] ?? 0; const d = comp.draws[photo.id] ?? 0;
                    const isWinner = picked === photo.id; const isLoser = picked !== null && picked !== "both" && picked !== photo.id;
                    return (
                      <button key={photo.id} type="button" onClick={() => vote(photo.id)} disabled={!!picked} aria-label={`Vote for photo: ${photo.caption}`} className={`glass-panel group relative w-full overflow-hidden rounded-3xl p-2 text-left transition active:scale-[0.98] ${isWinner ? "border-[#F3E6C8] shadow-[0_0_28px_rgba(243,230,200,0.45)]" : isLoser ? "opacity-45" : "hover:border-[#E8B4CB]/50"}`}>
                        <div className="relative w-full overflow-hidden rounded-2xl bg-[#0B0814]">
                          <img src={photo.url} alt={photo.caption} className="block h-auto max-h-[62vh] w-full object-contain" />
                          <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 font-vt text-[14px] text-[#F3E6C8] backdrop-blur">🏆 {w} wins</span>
                          {isWinner && <span className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-[#F3E6C8] text-[#24153B]"><Check size={16} /></span>}
                        </div>
                        <p className="font-hand px-1 pt-2 text-[20px] leading-tight text-[#FBF7FE]">{photo.caption}</p>
                        <p className="px-1 pb-1 text-[10px] text-[#A992D2]">{formatDateNice(photo.date)} · {d} both-good</p>
                        {i === 0 && <span className="absolute left-1/2 top-full z-10 grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-[#170F26] bg-gradient-to-br from-[#E8B4CB] to-[#A992D2] font-pixel text-[9px] text-[#140C24] shadow">VS</span>}
                      </button>
                    );
                  })}
                </div>
              )}

              <button type="button" onClick={() => vote("both")} disabled={!!picked} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[#E8B4CB]/50 bg-[#2A1D45]/70 py-3 text-[13px] font-semibold text-[#F2C6DC] transition hover:bg-[#3A2961] disabled:opacity-50">
                <Heart size={15} className="text-[#E8B4CB]" fill="#E8B4CB" /> Both good — give them both a point
              </button>

              {/* Leaderboard */}
              <div className="glass-panel rounded-3xl p-3">
                <h3 className="flex items-center gap-2 font-pixel text-[8px] tracking-widest text-[#F3E6C8]"><Crown size={13} /> LEADERBOARD</h3>
                <div className="mt-2 space-y-1.5">
                  {leaderboard.map(({ item, wins, draws, score }, idx) => (
                    <div key={item.id} className={`flex items-center gap-2.5 rounded-2xl px-2.5 py-2 ${idx === 0 && score > 0 ? "border border-[#F3E6C8]/50 bg-[#3A2A14]/60" : "bg-white/5"}`}>
                      <span className="w-6 text-center font-vt text-[18px] text-[#C6B3D8]">{idx === 0 && score > 0 ? "👑" : `${idx + 1}`}</span>
                      <img src={item.url} alt="" className="h-9 w-9 shrink-0 rounded-lg object-cover" />
                      <span className="min-w-0 flex-1"><span className="font-hand block truncate text-[18px] leading-tight text-[#FBF7FE]">{item.caption}</span><span className="text-[10px] text-[#A992D2]">{wins} wins · {draws} both-good</span></span>
                      <span className="font-vt text-[16px] text-[#F3E6C8]">{score.toFixed(1)} pts</span>
                    </div>
                  ))}
                </div>
                {champion && <p className="font-hand mt-2 text-center text-[19px] text-[#F3E6C8]">current champion: “{champion.item.caption}” ♡</p>}
              </div>
            </div>
          )
        ) : items.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-4 text-center">
            <div className="glass-panel flex flex-col items-center rounded-3xl p-6">
              <div className="relative mb-3 grid h-20 w-20 place-items-center rounded-2xl border border-[#D3C2EE]/25 bg-[#25193F]"><PixelMemoriesIcon size={48} /><span className="absolute -right-2 -top-2"><PixelStar size={14} color="#E8B4CB" /></span></div>
              <h3 className="font-hand text-[26px] leading-tight text-[#FBF7FE]">Our gallery is waiting for us</h3>
              <p className="mt-2 max-w-[240px] text-[12px] leading-relaxed text-[#C6B3D8]/90">Drop your photos into <span className="font-vt text-[15px] text-[#E8B4CB]">public/assets/images/</span> — or upload them here. Everything saves on this phone.</p>
              <button type="button" onClick={() => fileInputRef.current?.click()} className="mt-5 flex items-center gap-2 rounded-2xl border border-[#E8B4CB]/45 bg-gradient-to-r from-[#5D418A] to-[#8C64AE] px-5 py-2.5 text-[12px] font-semibold text-white shadow-[0_6px_20px_rgba(140,100,174,0.38)] transition hover:brightness-110 active:scale-95"><ImagePlus size={15} /><span>Upload Your Photos</span></button>
            </div>
          </div>
        ) : (
          <div className="columns-2 gap-3 pb-4">
            {items.map((photo, idx) => (
              <button key={photo.id} type="button" onClick={() => openViewer(idx)} aria-label={`View photo: ${photo.caption}`} style={{ animationDelay: `${Math.min(idx, 10) * 80}ms` }} className="anim-photo-in glass-panel group mb-3 flex w-full break-inside-avoid flex-col overflow-hidden rounded-2xl p-1.5 text-left transition hover:border-[#E8B4CB]/40 active:scale-[0.97]">
                <div className="relative w-full overflow-hidden rounded-xl bg-[#0B0814]">
                  <img src={photo.url} alt={photo.caption} loading="lazy" className="block h-auto w-full transition duration-300 group-hover:scale-[1.03]" />
                  {photo.builtin && <span className="absolute left-1.5 top-1.5 rounded-full bg-black/55 px-1.5 py-0.5 font-vt text-[12px] text-[#F3E6C8] backdrop-blur">kept ♡</span>}
                  {(comp.wins[photo.id] ?? 0) > 0 && <span className="absolute right-1.5 top-1.5 rounded-full bg-[#F3E6C8] px-1.5 py-0.5 font-vt text-[12px] text-[#24153B]">🏆 {comp.wins[photo.id]}</span>}
                </div>
                <div className="px-1 pt-2 pb-1"><p className="font-hand line-clamp-2 text-[17px] leading-tight text-[#FBF7FE]">{photo.caption}</p><p className="mt-1 flex items-center gap-1 text-[10px] text-[#A992D2]"><Calendar size={10} /><span>{formatDateNice(photo.date)}</span></p></div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Upload sheet */}
      {pendingUploads.length > 0 && (
        <div className="absolute inset-0 z-30 flex flex-col bg-[#0E091A]/95 backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3"><h3 className="font-pixel text-[8.5px] tracking-wider text-[#FBF7FE]">ADD {pendingUploads.length} {pendingUploads.length === 1 ? "MEMORY" : "MEMORIES"}</h3><button type="button" onClick={cancelPending} aria-label="Cancel upload" className="rounded-full p-1 text-[#C6B3D8] hover:bg-white/10"><X size={16} /></button></div>
          <div className="no-scrollbar flex-1 space-y-3 overflow-y-auto p-3.5">
            {pendingUploads.map((item, idx) => (
              <div key={item.previewUrl} className="glass-panel rounded-2xl p-3"><div className="flex gap-3"><img src={item.previewUrl} alt="Upload preview" className="h-20 w-20 shrink-0 rounded-xl border border-white/15 object-cover" /><div className="min-w-0 flex-1 space-y-2"><input type="text" value={item.caption} onChange={(e) => setPendingUploads((prev) => prev.map((p, i) => (i === idx ? { ...p, caption: e.target.value } : p)))} placeholder="Write a sweet caption…" maxLength={120} className="w-full rounded-xl border border-white/15 bg-[#120C21]/80 px-2.5 py-1.5 text-[12px] text-[#FBF7FE] placeholder-[#A992D2]/55 outline-none focus:border-[#E8B4CB]/60" /><input type="date" value={item.date} onChange={(e) => setPendingUploads((prev) => prev.map((p, i) => (i === idx ? { ...p, date: e.target.value } : p)))} aria-label="Memory date" className="w-full rounded-xl border border-white/15 bg-[#120C21]/80 px-2.5 py-1.5 text-[11px] text-[#D3C2EE] outline-none focus:border-[#E8B4CB]/60" /></div></div></div>
            ))}
          </div>
          <div className="flex gap-2 border-t border-white/10 p-3.5"><button type="button" onClick={cancelPending} disabled={saving} className="flex-1 rounded-2xl border border-white/15 py-2.5 text-[12px] font-medium text-[#D3C2EE]">Cancel</button><button type="button" onClick={commitUploads} disabled={saving} className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#6B4B9E] to-[#B07CB5] py-2.5 text-[12px] font-semibold text-white">{saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}<span>{saving ? "Saving…" : "Save to Phone"}</span></button></div>
        </div>
      )}

      {/* Viewer */}
      {currentViewerItem && viewerIndex !== null && (
        <div className="anim-fade-soft absolute inset-0 z-40 flex flex-col bg-[#080510]/96 backdrop-blur-xl" role="dialog" aria-modal="true" aria-label="Full screen photo viewer">
          <div className="flex shrink-0 items-center justify-between px-3 py-2.5">
            <button type="button" onClick={() => { sound.tap(); setViewerIndex(null); }} aria-label="Close photo viewer" className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-medium text-white"><X size={14} /><span>Close</span></button>
            <span className="font-vt text-[16px] text-[#C6B3D8]">{viewerIndex + 1} / {items.length}</span>
            <div className="flex items-center gap-1.5">
              {!currentViewerItem.builtin && <button type="button" onClick={() => { sound.tap(); setEditingViewer((v) => !v); setEditCaption(currentViewerItem.caption); setEditDate(currentViewerItem.date); }} aria-label="Edit photo caption and date" className="grid h-8 w-8 place-items-center rounded-full bg-white/10 text-[#D3C2EE]"><Pencil size={13} /></button>}
              {!currentViewerItem.builtin && <button type="button" onClick={() => setConfirmDeleteId(currentViewerItem.id)} aria-label="Delete photo" className="grid h-8 w-8 place-items-center rounded-full bg-white/10 text-[#E8B4CB]"><Trash2 size={13} /></button>}
              {currentViewerItem.builtin && <span className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1.5 text-[10px] text-[#F3E6C8]"><Sparkles size={11} /> kept photo</span>}
            </div>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 py-2">
            <img key={currentViewerItem.id} src={currentViewerItem.url} alt={currentViewerItem.caption} className="anim-viewer-zoom max-h-full max-w-full rounded-2xl border border-white/10 object-contain shadow-[0_12px_38px_rgba(0,0,0,0.65)]" />
            {items.length > 1 && (<><button type="button" onClick={() => navigateViewer(-1)} aria-label="Previous photo" className="absolute left-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-[#120B21]/75 text-white backdrop-blur-md"><ChevronLeft size={18} /></button><button type="button" onClick={() => navigateViewer(1)} aria-label="Next photo" className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-[#120B21]/75 text-white backdrop-blur-md"><ChevronRight size={18} /></button></>)}
          </div>
          <div className="glass-panel shrink-0 rounded-t-3xl border-x-0 border-b-0 px-4 py-3.5">
            {confirmDeleteId === currentViewerItem.id ? (
              <div className="space-y-2.5 text-center"><p className="text-[12px] text-[#FCEBF4]">Remove this memory from Pocket Garden?</p><div className="flex gap-2"><button type="button" onClick={() => setConfirmDeleteId(null)} className="flex-1 rounded-xl border border-white/15 py-2 text-[12px] text-[#D3C2EE]">Keep it</button><button type="button" onClick={() => handleDelete(currentViewerItem.id)} className="flex-1 rounded-xl bg-[#9B3B65] py-2 text-[12px] font-semibold text-white">Delete</button></div></div>
            ) : editingViewer && !currentViewerItem.builtin ? (
              <div className="space-y-2"><input type="text" value={editCaption} onChange={(e) => setEditCaption(e.target.value)} placeholder="Caption…" className="w-full rounded-xl border border-white/20 bg-[#130C24] px-3 py-2 text-[12px] text-white outline-none focus:border-[#E8B4CB]" /><div className="flex gap-2"><input type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} className="flex-1 rounded-xl border border-white/20 bg-[#130C24] px-3 py-1.5 text-[11px] text-[#D3C2EE] outline-none" /><button type="button" onClick={saveViewerEdit} disabled={saving} className="rounded-xl bg-[#8A64B8] px-4 py-1.5 text-[12px] font-semibold text-white">Save</button></div></div>
            ) : (
              <div><p className="font-hand text-[23px] leading-snug text-[#FBF7FE]">{currentViewerItem.caption}</p><p className="mt-1 flex items-center gap-1.5 text-[11px] text-[#C6B3D8]"><Calendar size={11} className="text-[#E8B4CB]" /><span>{formatDateNice(currentViewerItem.date)}</span><span className="ml-2 flex items-center gap-1 text-[#F3E6C8]"><PixelHeart size={10} /> {comp.wins[currentViewerItem.id] ?? 0} competition wins</span></p></div>
            )}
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
