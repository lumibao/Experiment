import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Heart, X } from "lucide-react";
import { sound } from "../../sound";
import { PIXEL_ALBUMS, PIXEL_HIGHLIGHTS, PIXEL_PHOTOS, PIXEL_STORIES, PIXELGRAM_OWNER, PIXELGRAM_YOU, photoById, photoUrl } from "./pixelgramData";
import { addComment, collectedCount, loadPixelgram, markStorySeen, markViewed, PIXELGRAM_KEY, saveState, setCaption, toggleLike, type PixelgramState } from "./pixelgramStore";

const STORY_MS = 5000;
type Tab = "grid" | "stories" | "albums" | "collection" | "profile";
const TABS: Array<{ id: Tab; label: string }> = [
  { id: "grid", label: "Grid" },
  { id: "stories", label: "Stories" },
  { id: "albums", label: "Albums" },
  { id: "collection", label: "Collection" },
  { id: "profile", label: "Profile" },
];

const pixelImg = (id: string, className = "") => {
  const photo = photoById(id);
  if (!photo) return null;
  return <img src={photoUrl(photo)} alt={`Pixel photo ${id.slice(3)}`} draggable={false} className={`[image-rendering:pixelated] object-cover ${className}`} />;
};

interface PixelgramAppProps {
  onBack: () => void;
}

/** Pixelgram: pixel-art photos in a grid, stories, albums, a collection, and a profile. */
export function PixelgramApp({ onBack }: PixelgramAppProps) {
  const [state, setState] = useState<PixelgramState>(() => loadPixelgram(localStorage.getItem(PIXELGRAM_KEY)));
  const [tab, setTab] = useState<Tab>("grid");
  const [viewer, setViewer] = useState<{ ids: string[]; index: number } | null>(null);
  const [story, setStory] = useState<number | null>(null);
  const [album, setAlbum] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);

  const update = (next: PixelgramState) => {
    setState(next);
    saveState(next);
  };

  const openViewer = (ids: string[], index: number) => {
    sound.tap();
    const id = ids[index];
    update(markViewed(state, id));
    setViewer({ ids, index });
  };

  const back = () => {
    if (viewer) return setViewer(null);
    if (story !== null) return setStory(null);
    if (album || highlight) {
      setAlbum(null);
      setHighlight(null);
      return;
    }
    onBack();
  };

  // Stories move on by themselves; each story counts as seen when it appears.
  useEffect(() => {
    if (story === null) return;
    const id = PIXEL_STORIES[story];
    if (!state.storiesSeen.includes(id)) update(markStorySeen(state, id));
    const t = window.setTimeout(() => {
      setStory((s) => (s !== null && s + 1 < PIXEL_STORIES.length ? s + 1 : null));
    }, STORY_MS);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story]);

  const title = viewer || story !== null ? "" : album ? PIXEL_ALBUMS.find((a) => a.id === album)?.title : highlight ? PIXEL_HIGHLIGHTS.find((h) => h.id === highlight)?.title : null;
  const collected = collectedCount(state);

  const grid = useMemo(() => {
    const ids = album ? PIXEL_ALBUMS.find((a) => a.id === album)?.photos ?? [] : highlight ? PIXEL_HIGHLIGHTS.find((h) => h.id === highlight)?.photos ?? [] : PIXEL_PHOTOS.map((p) => p.id);
    return ids;
  }, [album, highlight]);

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-[#F3EEF8] text-[#2B2236]">
      <header className="flex items-center justify-between px-4 pb-2 pt-3">
        <button type="button" onClick={back} aria-label={album || highlight ? "Back" : "Back to Home Screen"} className="flex items-center gap-1 rounded px-1 font-vt text-[17px] text-[#6B4E9E] transition active:scale-95">
          <ArrowLeft size={17} /> {album || highlight ? "Pixelgram" : "Home"}
        </button>
        <h1 className="font-pixel text-[11px] tracking-wide text-[#6B4E9E]">PIXELGRAM</h1>
        <span className="w-12" />
      </header>

      {!album && !highlight && (
        <nav aria-label="Pixelgram sections" className="flex gap-1 overflow-x-auto px-3 pb-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                sound.tap();
                setTab(t.id);
              }}
              aria-pressed={tab === t.id}
              className={`shrink-0 rounded-full px-3 py-1 font-vt text-[15px] transition active:scale-95 ${tab === t.id ? "bg-[#6B4E9E] text-white" : "bg-white/70 text-[#6B4E9E]"}`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      )}

      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pb-6">
        {(album || highlight) && (
          <>
            <h2 className="px-1 pb-2 font-vt text-[22px] text-[#2B2236]">{title}</h2>
            <PhotoGrid ids={grid} onOpen={(i) => openViewer(grid, i)} />
          </>
        )}

        {!album && !highlight && tab === "grid" && (
          <>
            <Highlights onOpen={(id) => setHighlight(id)} />
            <PhotoGrid ids={PIXEL_PHOTOS.map((p) => p.id)} onOpen={(i) => openViewer(PIXEL_PHOTOS.map((p) => p.id), i)} />
          </>
        )}

        {!album && !highlight && tab === "stories" && (
          <ul aria-label="Stories" className="grid grid-cols-3 gap-3 pt-2">
            {PIXEL_STORIES.map((id, i) => {
              const seen = state.storiesSeen.includes(id);
              return (
                <li key={id}>
                  <button type="button" onClick={() => setStory(i)} aria-label={`Story ${i + 1}${seen ? ", seen" : ""}`} className="w-full transition active:scale-95">
                    <span className={`block p-[3px] ${seen ? "bg-[#C9BBDB]" : "bg-gradient-to-br from-[#D9708F] to-[#6B4E9E]"}`}>
                      <span className="block bg-[#F3EEF8] p-[2px]">{pixelImg(id, "aspect-square w-full")}</span>
                    </span>
                    <span className="mt-1 block text-center font-vt text-[13px] text-[#6B4E9E]">{PIXELGRAM_OWNER.name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {!album && !highlight && tab === "albums" && (
          <ul aria-label="Albums" className="space-y-3 pt-2">
            {PIXEL_ALBUMS.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => setAlbum(a.id)} className="flex w-full items-center gap-3 rounded-[14px] border-2 border-[#6B4E9E]/30 bg-white/70 p-2 text-left transition active:scale-[0.99]">
                  <span className="grid h-14 w-14 shrink-0 grid-cols-2 gap-[2px] overflow-hidden">
                    {a.photos.slice(0, 4).map((id) => (
                      <span key={id} className="block overflow-hidden">{pixelImg(id, "h-full w-full")}</span>
                    ))}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-vt text-[18px] leading-tight">{a.title}</span>
                    <span className="block text-[12px] text-[#6B4E9E]">{a.photos.length} photos</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {!album && !highlight && tab === "collection" && (
          <section aria-label="Pixel collection" className="pt-2">
            <p className="px-1 pb-3 font-vt text-[17px] text-[#6B4E9E]">{collected}/{PIXEL_PHOTOS.length} collected. Open a photo to add it.</p>
            <ul className="grid grid-cols-3 gap-2">
              {PIXEL_PHOTOS.map((p) => {
                const got = state.viewed.includes(p.id);
                return (
                  <li key={p.id} className={`aspect-square border-2 ${got ? "border-[#6B4E9E]" : "border-dashed border-[#6B4E9E]/40 bg-white/50"} overflow-hidden`}>
                    {got ? pixelImg(p.id, "h-full w-full") : <span className="grid h-full w-full place-items-center font-pixel text-[14px] text-[#6B4E9E]/50">?</span>}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {!album && !highlight && tab === "profile" && (
          <section aria-label="Profile" className="pt-3 text-center">
            <span className="mx-auto grid h-20 w-20 place-items-center border-[3px] border-[#6B4E9E] bg-[#6B4E9E] font-pixel text-[22px] text-white">H</span>
            <h2 className="mt-2 font-vt text-[24px]">{PIXELGRAM_OWNER.name}</h2>
            <p className="text-[12px] text-[#6B4E9E]">{PIXELGRAM_OWNER.handle}</p>
            <p className="mx-auto mt-2 max-w-[260px] text-[13px] leading-snug">{PIXELGRAM_OWNER.bio}</p>
            <div className="mx-auto mt-4 grid max-w-[260px] grid-cols-3 text-center">
              <Stat n={PIXEL_PHOTOS.length} label="photos" />
              <Stat n={PIXEL_STORIES.length} label="stories" />
              <Stat n={collected} label="collected" />
            </div>
            <p className="mt-4 text-[11px] text-[#6B4E9E]/80">Likes and comments stay on this phone.</p>
          </section>
        )}
      </div>

      {viewer && (
        <Viewer
          ids={viewer.ids}
          index={viewer.index}
          state={state}
          onChange={(index) => {
            const id = viewer.ids[index];
            update(markViewed(state, id));
            setViewer({ ...viewer, index });
          }}
          onClose={() => setViewer(null)}
          onLike={(id) => update(toggleLike(state, id))}
          onComment={(id, text) => update(addComment(state, id, text, Date.now()))}
          onCaption={(id, text) => update(setCaption(state, id, text))}
        />
      )}

      {story !== null && (
        <div className="absolute inset-0 z-30 flex flex-col bg-[#14101E] text-white" role="dialog" aria-label={`Story ${story + 1}`}>
          <div className="flex gap-1 px-3 pt-3" aria-hidden="true">
            {PIXEL_STORIES.map((_, i) => (
              <span key={i} className="h-[3px] flex-1 overflow-hidden rounded bg-white/25">
                <span key={`${story}-${i}`} className="block h-full bg-white" style={{ width: i < story ? "100%" : i === story ? "100%" : "0%", animation: i === story ? `storyFill ${STORY_MS}ms linear both` : undefined }} />
              </span>
            ))}
          </div>
          <div className="flex items-center justify-between px-4 py-3 font-vt text-[16px]">
            <span>{PIXELGRAM_OWNER.name}</span>
            <button type="button" onClick={() => setStory(null)} aria-label="Close story" className="grid h-8 w-8 place-items-center rounded-full bg-white/10"><X size={16} /></button>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center">
            {pixelImg(PIXEL_STORIES[story], "max-h-full max-w-full")}
            <button type="button" aria-label="Previous story" className="absolute inset-y-0 left-0 w-1/3" onClick={() => setStory(Math.max(0, story - 1))} />
            <button type="button" aria-label="Next story" className="absolute inset-y-0 right-0 w-2/3" onClick={() => (story + 1 < PIXEL_STORIES.length ? setStory(story + 1) : setStory(null))} />
          </div>
        </div>
      )}
    </div>
  );

  function Highlights({ onOpen }: { onOpen: (id: string) => void }) {
    return (
      <ul aria-label="Highlights" className="no-scrollbar -mx-1 mb-3 flex gap-3 overflow-x-auto px-1 pt-2">
        {PIXEL_HIGHLIGHTS.map((h) => (
          <li key={h.id} className="shrink-0">
            <button type="button" onClick={() => onOpen(h.id)} className="flex w-16 flex-col items-center gap-1 transition active:scale-95">
              <span className="grid h-14 w-14 place-items-center overflow-hidden rounded-full border-2 border-[#6B4E9E] bg-white">{pixelImg(h.photos[0], "h-full w-full")}</span>
              <span className="w-full truncate text-center font-vt text-[12px] text-[#6B4E9E]">{h.title}</span>
            </button>
          </li>
        ))}
      </ul>
    );
  }
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div>
      <p className="font-vt text-[22px] leading-none">{n}</p>
      <p className="text-[11px] text-[#6B4E9E]">{label}</p>
    </div>
  );
}

function PhotoGrid({ ids, onOpen }: { ids: string[]; onOpen: (index: number) => void }) {
  return (
    <ul aria-label="Photo grid" className="grid grid-cols-3 gap-[2px]">
      {ids.map((id, i) => (
        <li key={id}>
          <button type="button" onClick={() => onOpen(i)} aria-label={`Open photo ${id.slice(3)}`} className="block aspect-square w-full overflow-hidden transition active:scale-95">
            {pixelImg(id, "h-full w-full")}
          </button>
        </li>
      ))}
    </ul>
  );
}

function Viewer({
  ids,
  index,
  state,
  onChange,
  onClose,
  onLike,
  onComment,
  onCaption,
}: {
  ids: string[];
  index: number;
  state: PixelgramState;
  onChange: (index: number) => void;
  onClose: () => void;
  onLike: (id: string) => void;
  onComment: (id: string, text: string) => void;
  onCaption: (id: string, text: string) => void;
}) {
  const id = ids[index];
  const photo = photoById(id);
  const liked = state.liked.includes(id);
  const count = (photo?.baseLikes ?? 0) + (liked ? 1 : 0);
  const comments = state.comments.filter((c) => c.photoId === id);
  const [draft, setDraft] = useState("");
  const [captionDraft, setCaptionDraft] = useState<string | null>(null);
  const caption = state.captions[id] ?? "";

  useEffect(() => {
    setDraft("");
    setCaptionDraft(null);
  }, [id]);

  return (
    <div className="absolute inset-0 z-20 flex flex-col bg-[#F3EEF8]" role="dialog" aria-label={`Photo ${id.slice(3)}`}>
      <header className="flex items-center justify-between px-3 pb-2 pt-3">
        <button type="button" onClick={onClose} aria-label="Close photo" className="grid h-9 w-9 place-items-center rounded-full bg-white/70 text-[#6B4E9E] transition active:scale-90"><X size={16} /></button>
        <span className="font-vt text-[15px] text-[#6B4E9E]">{index + 1} / {ids.length}</span>
        <span className="w-9" />
      </header>
      <div className="relative min-h-0 flex-1 bg-[#14101E]">
        {pixelImg(id, "h-full w-full")}
        <button type="button" aria-label="Previous photo" disabled={index === 0} onClick={() => onChange(index - 1)} className="absolute left-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/80 text-[#6B4E9E] disabled:opacity-30"><ChevronLeft size={18} /></button>
        <button type="button" aria-label="Next photo" disabled={index >= ids.length - 1} onClick={() => onChange(index + 1)} className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/80 text-[#6B4E9E] disabled:opacity-30"><ChevronRight size={18} /></button>
      </div>
      <div className="max-h-[42%] overflow-y-auto px-4 pb-4 pt-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => { sound.tap(); onLike(id); }} aria-pressed={liked} aria-label={`Like photo ${id.slice(3)}`} className={`flex items-center gap-1.5 transition active:scale-90 ${liked ? "text-[#D9708F]" : "text-[#6B4E9E]"}`}>
            <Heart size={20} fill={liked ? "currentColor" : "none"} /> <span className="font-vt text-[16px]">{count}</span>
          </button>
          <button type="button" onClick={() => setCaptionDraft(captionDraft === null ? caption : null)} className="font-vt text-[15px] text-[#6B4E9E] underline-offset-2 hover:underline">{caption ? "Edit caption" : "Add caption"}</button>
        </div>
        {caption && captionDraft === null && <p className="mt-2 text-[14px]">{caption}</p>}
        {captionDraft !== null && (
          <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); onCaption(id, captionDraft); setCaptionDraft(null); }}>
            <input value={captionDraft} onChange={(e) => setCaptionDraft(e.target.value)} maxLength={120} aria-label={`Caption for photo ${id.slice(3)}`} className="min-w-0 flex-1 rounded-full border border-[#6B4E9E]/30 bg-white px-3 py-1.5 text-[14px] outline-none" placeholder="Write a caption" />
            <button type="submit" className="rounded-full bg-[#6B4E9E] px-3 font-vt text-[15px] text-white">Save</button>
          </form>
        )}
        <ul aria-label={`Comments on photo ${id.slice(3)}`} className="mt-3 space-y-1.5">
          {comments.map((c) => (
            <li key={c.id} className="text-[14px]"><span className="font-semibold">{PIXELGRAM_YOU.name}</span> {c.text}</li>
          ))}
        </ul>
        <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!draft.trim()) return; sound.tap(); onComment(id, draft); setDraft(""); }}>
          <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={160} aria-label={`Comment on photo ${id.slice(3)}`} className="min-w-0 flex-1 rounded-full border border-[#6B4E9E]/30 bg-white px-3 py-1.5 text-[14px] outline-none" placeholder="Add a comment" />
          <button type="submit" disabled={!draft.trim()} className="rounded-full bg-[#6B4E9E] px-3 font-vt text-[15px] text-white disabled:opacity-40">Post</button>
        </form>
      </div>
    </div>
  );
}
