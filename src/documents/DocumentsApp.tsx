import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, BookmarkCheck, Bookmark, ChevronLeft, ChevronRight, Moon, Star, Sun } from "lucide-react";
import type { LetterEntry } from "../types";
import { useSwipe, type SwipeDir } from "../hooks/useSwipe";
import { sound } from "../sound";
import { prefersReducedMotion } from "../motion";
import { PixelDocumentsIcon } from "../components/PixelArt";
import { buildLongLetter } from "./longLetter";
import {
  buildAnniversaryLetter,
  loadDocumentsState,
  visibleDocuments,
  saveDocumentsState,
  type DocumentsState,
  type PocketDocument,
} from "./documents";

interface DocumentsAppProps {
  /** Opens this document straight away, used by the secret link. */
  openDocId?: string | null;
  onBack: () => void;
  letter: LetterEntry;
}

/** Documents: an archive of in-app documents. The list shows files; the reader shows pages. */
export function DocumentsApp({ onBack, letter, openDocId = null }: DocumentsAppProps) {
  const [state, setState] = useState<DocumentsState>(() => loadDocumentsState());
  const [openId, setOpenId] = useState<string | null>(openDocId);
  // A link from Messages can ask for one specific document to open right away.
  useEffect(() => {
    if (openDocId) setOpenId(openDocId);
  }, [openDocId]);
  const [picking, setPicking] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const timerRef = useRef<number | null>(null);

  // Secret documents are only in the list after their link has been opened.
  const documents = useMemo<PocketDocument[]>(
    () => visibleDocuments([buildAnniversaryLetter(letter), buildLongLetter()], state),
    [letter, state]
  );
  const openDoc = documents.find((d) => d.id === openId) ?? null;

  const persist = (patch: Partial<DocumentsState>) => {
    setState((prev) => {
      const next = { ...prev, ...patch };
      saveDocumentsState(next);
      return next;
    });
  };

  // Record when each document was first added. Stored once, never overwritten.
  useEffect(() => {
    const missing = documents.filter((d) => !state.addedAt[d.id]);
    if (missing.length === 0) return;
    const now = Date.now();
    persist({ addedAt: { ...state.addedAt, ...Object.fromEntries(missing.map((d) => [d.id, now])) } });
    // Runs once per document list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documents]);

  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  const delay = (ms: number, fn: () => void) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(fn, prefersReducedMotion() ? 0 : ms);
  };

  const openDocument = (id: string) => {
    sound.tap();
    setPicking(id);
    delay(200, () => {
      setPicking(null);
      setOpenId(id);
    });
  };

  const closeDocument = () => {
    setClosing(true);
    delay(260, () => {
      setOpenId(null);
      setClosing(false);
    });
  };

  if (openDoc) {
    return (
      <DocumentReader
        key={openDoc.id}
        doc={openDoc}
        state={state}
        closing={closing}
        onPersist={persist}
        onClose={closeDocument}
      />
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#0E0A18] text-white">
      <header className="flex items-center gap-2 px-4 pb-2 pt-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Home Screen"
          className="flex items-center gap-1 rounded-full px-2 py-1 font-vt text-[17px] text-[#D3C2EE] transition active:scale-95"
        >
          <ArrowLeft size={17} /> Home
        </button>
      </header>
      <div className="px-5">
        <p className="font-pixel text-[9px] tracking-[0.2em] text-[#E8B4CB]/80">DOCUMENTS</p>
        <h1 className="mt-1 font-vt text-[30px] leading-none text-[#F6EEDC]">Our Little Archive</h1>
        <p className="mt-1 font-vt text-[15px] text-[#A992D2]">
          {documents.length} {documents.length === 1 ? "document" : "documents"} · kept in this phone
        </p>
      </div>

      <ul className="no-scrollbar mt-4 min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-6" aria-label="Files">
        {documents.map((doc) => {
          const added = state.addedAt[doc.id];
          const favorite = state.favorites.includes(doc.id);
          const last = state.lastPage[doc.id];
          return (
            <li key={doc.id}>
              <button
                type="button"
                onClick={() => openDocument(doc.id)}
                aria-label={`Open ${doc.name}`}
                className={`flex w-full items-center gap-3 rounded-[22px] border border-white/10 bg-white/[0.035] p-3 text-left transition active:scale-[0.985] ${
                  picking === doc.id ? "anim-doc-pick" : ""
                }`}
              >
                <span className="relative grid h-[92px] w-[68px] shrink-0 place-items-end overflow-hidden rounded-[6px] bg-[#F6EEDC] p-2 shadow-[0_8px_18px_rgba(0,0,0,0.45)]">
                  <span className="absolute inset-x-2 top-3 space-y-[3px]" aria-hidden>
                    {[0, 1, 2, 3, 4, 5].map((i) => (
                      <span key={i} className="block h-[2px] rounded bg-[#C98AA6]/70" style={{ width: i === 0 ? "70%" : i === 5 ? "45%" : "100%" }} />
                    ))}
                  </span>
                  <span className="font-hand text-[11px] leading-none text-[#4A3868]">♡</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="shrink-0"><PixelDocumentsIcon size={18} /></span>
                    <span className="truncate font-vt text-[19px] leading-tight text-[#F6EEDC]">{doc.name}</span>
                    {favorite && <Star size={13} className="shrink-0 fill-[#F3E6C8] text-[#F3E6C8]" aria-label="Favorite" />}
                  </span>
                  <span className="mt-0.5 block font-vt text-[14px] text-[#C6B3D8]">{doc.typeLabel}</span>
                  <span className="mt-1 block font-vt text-[13px] text-[#A992D2]/90">
                    {doc.pages.length} {doc.pages.length === 1 ? "page" : "pages"}
                    {added ? ` · added ${new Date(added).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}` : ""}
                    {last !== undefined && last > 0 ? ` · on page ${last + 1}` : ""}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

    </div>
  );
}

interface DocumentReaderProps {
  doc: PocketDocument;
  state: DocumentsState;
  closing: boolean;
  onPersist: (patch: Partial<DocumentsState>) => void;
  onClose: () => void;
}

function DocumentReader({ doc, state, closing, onPersist, onClose }: DocumentReaderProps) {
  const pageCount = doc.pages.length;
  const start = Math.min(Math.max(0, state.lastPage[doc.id] ?? 0), pageCount - 1);
  const [page, setPage] = useState(start);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [drag, setDrag] = useState<number | null>(null);
  const [scrollFrac, setScrollFrac] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  const night = state.theme === "night";
  const isFavorite = state.favorites.includes(doc.id);
  const isBookmarked = state.bookmarks[doc.id] === page;
  const reduced = prefersReducedMotion();

  const go = (delta: 1 | -1) => {
    const next = page + delta;
    if (next < 0 || next >= pageCount) return;
    sound.tap();
    setDirection(delta);
    setScrollFrac(0);
    setPage(next);
    onPersist({ lastPage: { ...state.lastPage, [doc.id]: next } });
  };

  const swipe = useSwipe({
    directions: ["left", "right"],
    lockDistance: 10,
    commitDistance: 56,
    flickVelocity: 0.45,
    onMove: (p, dir: SwipeDir) => {
      // Edge-aware: past the first or last page the paper gives only a little.
      const atEdge = (dir === "left" && page >= pageCount - 1) || (dir === "right" && page <= 0);
      const shown = atEdge ? p * 0.25 : p;
      setDrag(dir === "left" ? -shown : shown);
    },
    onCommit: (dir) => {
      setDrag(null);
      if (dir === "left") go(1);
      else go(-1);
    },
    onCancel: () => setDrag(null),
  });

  // Reading resumes where it stopped. The last page is saved on every turn.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [page]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    setScrollFrac(max > 0 ? el.scrollTop / max : 1);
  };

  const progress = ((page + scrollFrac) / pageCount) * 100;
  const current = doc.pages[page];

  const toggleFavorite = () => {
    sound.tap();
    const favorites = isFavorite ? state.favorites.filter((id) => id !== doc.id) : [...state.favorites, doc.id];
    onPersist({ favorites });
  };

  const toggleBookmark = () => {
    sound.tap();
    const bookmarks = { ...state.bookmarks };
    if (isBookmarked) delete bookmarks[doc.id];
    else bookmarks[doc.id] = page;
    onPersist({ bookmarks });
  };

  const toggleTheme = () => {
    sound.tap();
    onPersist({ theme: night ? "paper" : "night" });
  };

  const paperStyle = night
    ? { background: "#1A1428", color: "#E9E0F5" }
    : { background: "#F7F0E3", color: "#2B2236" };

  return (
    <div
      className={`flex h-full min-h-0 flex-col ${night ? "bg-[#0C0916]" : "bg-[#17121F]"} text-[#F6EEDC]`}
      style={{ transformOrigin: "50% 0%" }}
    >
      <header className="flex items-center gap-2 px-3 pb-2 pt-3">
        <button
          type="button"
          onClick={onClose}
          aria-label="Back to documents"
          className="flex items-center gap-1 rounded-full px-2 py-1 font-vt text-[16px] text-[#D3C2EE] transition active:scale-95"
        >
          <ArrowLeft size={16} /> Documents
        </button>
        <p className="min-w-0 flex-1 truncate text-center font-vt text-[15px] text-[#C6B3D8]">{doc.name}</p>
        <button
          type="button"
          onClick={toggleFavorite}
          aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
          aria-pressed={isFavorite}
          className="grid h-8 w-8 place-items-center rounded-full text-[#F3E6C8] transition active:scale-90"
        >
          <Star size={17} className={isFavorite ? "fill-[#F3E6C8]" : ""} />
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={night ? "Switch to paper reading" : "Switch to night reading"}
          className="grid h-8 w-8 place-items-center rounded-full text-[#D3C2EE] transition active:scale-90"
        >
          {night ? <Sun size={17} /> : <Moon size={17} />}
        </button>
      </header>

      <div
        role="progressbar"
        aria-label="Reading progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress)}
        className="mx-4 h-[3px] overflow-hidden rounded-full bg-white/10"
      >
        <div className="h-full rounded-full bg-gradient-to-r from-[#A992D2] to-[#E8B4CB] transition-[width] duration-300" style={{ width: `${progress}%` }} />
      </div>

      <div className="relative mx-3 mt-3 min-h-0 flex-1">
        <div
          {...swipe}
          className={`anim-doc-paper h-full overflow-hidden rounded-[10px] shadow-[0_18px_40px_rgba(0,0,0,0.5)] ${
            closing ? "anim-doc-fold" : ""
          }`}
          style={{
            ...paperStyle,
            transform: drag !== null ? `translate3d(${drag}px, 0, 0)` : undefined,
            transition: drag === null ? "transform 280ms cubic-bezier(.2,.8,.2,1)" : "none",
            touchAction: "pan-y",
          }}
        >
          <div
            ref={scrollRef}
            onScroll={onScroll}
            className="no-scrollbar h-full overflow-y-auto px-6 pb-4 pt-7"
            style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
          >
            <div key={page} className={reduced ? "" : direction === 1 ? "anim-page-in-right" : "anim-page-in-left"}>
              {page === 0 && (
                <div className="mb-6 border-b pb-4 text-center" style={{ borderColor: night ? "rgba(233,224,245,0.15)" : "rgba(43,34,54,0.15)" }}>
                  <p className="text-[9px] uppercase tracking-[0.24em] opacity-60">{doc.dateLabel}</p>
                  <h2 className="mt-2 text-[21px] leading-snug">{doc.letterTitle}</h2>
                </div>
              )}
              <div className="space-y-4 text-[15.5px] leading-[1.7]">
                {current.blocks.map((block, i) => {
                  if (block.kind === "salutation") return <p key={i} className="italic">{block.text}</p>;
                  if (block.kind === "signature") {
                    return (
                      <p key={i} className="pt-2 text-right italic" style={{ color: night ? "#E8B4CB" : "#8A4E6E" }}>
                        {block.text}
                      </p>
                    );
                  }
                  return <p key={i} className="text-justify" style={{ hyphens: "auto" }}>{block.text}</p>;
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="flex items-center justify-between gap-2 px-3 pb-3 pt-3">
        <button
          type="button"
          onClick={() => go(-1)}
          disabled={page === 0}
          aria-label="Previous page"
          className="grid h-10 w-10 place-items-center rounded-full border border-white/15 text-[#D3C2EE] transition active:scale-90 disabled:opacity-30"
        >
          <ChevronLeft size={18} />
        </button>
        <div className="flex flex-col items-center gap-1">
          <span className="font-vt text-[15px] tabular-nums text-[#C6B3D8]" aria-live="polite">
            Page {page + 1} of {pageCount}
          </span>
          <button
            type="button"
            onClick={toggleBookmark}
            aria-pressed={isBookmarked}
            className="flex items-center gap-1 font-vt text-[13px] text-[#E8B4CB] transition active:scale-95"
          >
            {isBookmarked ? <BookmarkCheck size={13} /> : <Bookmark size={13} />}
            {isBookmarked ? "Bookmarked" : "Bookmark this page"}
          </button>
        </div>
        <button
          type="button"
          onClick={() => go(1)}
          disabled={page >= pageCount - 1}
          aria-label="Next page"
          className="grid h-10 w-10 place-items-center rounded-full border border-white/15 text-[#D3C2EE] transition active:scale-90 disabled:opacity-30"
        >
          <ChevronRight size={18} />
        </button>
      </footer>
    </div>
  );
}
