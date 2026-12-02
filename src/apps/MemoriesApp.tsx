import { useEffect, useRef, useState } from "react";
import { ChevronLeft, Play, Plus, AlertCircle, X, Loader2 } from "lucide-react";
import { deleteGalleryMedia, deleteMemory } from "../storage";
import { importGalleryFiles, type ImportProgress, type ImportSummary } from "../gallery/media";
import { useGallery, type GalleryItem } from "../gallery/useGallery";
import { MediaViewer } from "../gallery/MediaViewer";
import { PixelMemoriesIcon } from "../components/PixelArt";
import { sound } from "../sound";

interface MemoriesAppProps {
  onBack: () => void;
  onCountChange: (count: number) => void;
}

export function MemoriesApp({ onBack, onCountChange }: MemoriesAppProps) {
  const { items, loading, error, reload } = useGallery();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<GalleryItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [result, setResult] = useState<ImportSummary | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  const fileInput = useRef<HTMLInputElement>(null);
  const resultTimer = useRef<number | null>(null);

  // The Home screen badge counts everything the Gallery shows.
  useEffect(() => {
    onCountChange(items.length);
  }, [items.length, onCountChange]);

  useEffect(() => {
    return () => {
      if (resultTimer.current) window.clearTimeout(resultTimer.current);
    };
  }, []);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const list = Array.from(files);
    if (fileInput.current) fileInput.current.value = ""; // allow picking the same file again later
    sound.unlock();
    setResult(null);
    setNotice(null);
    setProgress({ done: 0, total: list.length, currentName: list[0].name });
    try {
      const summary = await importGalleryFiles(list, (p) => setProgress(p));
      setResult(summary);
      await reload();
    } catch {
      setNotice("Couldn't add these files. Check that this phone has free storage, then try again.");
    } finally {
      setProgress(null);
      if (resultTimer.current) window.clearTimeout(resultTimer.current);
      resultTimer.current = window.setTimeout(() => setResult(null), 4200);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete || !pendingDelete.recordId) return;
    setDeleting(true);
    try {
      if (pendingDelete.origin === "legacy") await deleteMemory(pendingDelete.recordId);
      else await deleteGalleryMedia(pendingDelete.recordId);
      sound.tap();
      setPendingDelete(null);
      setOpenIndex(null);
      await reload();
    } catch {
      setNotice("Couldn't delete this item. It's still here, so you can try again.");
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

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
        <h2 className="font-pixel text-[9px] tracking-wider text-[#FBF7FE]">MEMORIES</h2>
        <span className="w-[62px]" aria-hidden="true" />
      </header>

      {/* Status and messages */}
      {(error || notice) && (
        <div role="alert" className="mx-3 mt-2 flex items-center gap-2 rounded-xl border border-[#E8B4CB]/40 bg-[#3B1E38]/85 px-3 py-2 text-[11.5px] leading-snug text-[#FCEBF4]">
          <AlertCircle size={14} className="shrink-0 text-[#E8B4CB]" />
          <span className="flex-1">{notice ?? error}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss message">
            <X size={13} />
          </button>
        </div>
      )}

      {progress && (
        <div role="status" className="anim-fade-soft absolute left-1/2 top-[64px] z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#E8B4CB]/35 bg-[#1E1436]/95 px-3.5 py-1.5 text-[11.5px] text-[#FBF7FE] shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
          <Loader2 size={13} className="animate-spin text-[#E8B4CB]" />
          <span className="tabular-nums">
            Adding {Math.min(progress.done + 1, progress.total)} of {progress.total}
          </span>
        </div>
      )}
      {!progress && result && (
        <div role="status" className="anim-fade-soft absolute left-1/2 top-[64px] z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#F3E6C8]/35 bg-[#1E1436]/95 px-3.5 py-1.5 text-[11.5px] text-[#FBF7FE] shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
          <span>
            {result.added > 0 ? `Added ${result.added}` : "Nothing new"}
            {result.skippedDuplicates > 0 ? ` · ${result.skippedDuplicates} already here` : ""}
            {result.failed.length > 0 ? ` · ${result.failed.length} couldn't be added` : ""}
          </span>
        </div>
      )}

      {/* Gallery body */}
      <div className="no-scrollbar relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 pb-24 pt-2.5">
        {loading && items.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <Loader2 size={22} className="animate-spin text-[#E8B4CB]" />
          </div>
        ) : items.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="grid h-20 w-20 place-items-center rounded-2xl border border-[#D3C2EE]/25 bg-[#25193F]">
              <PixelMemoriesIcon size={46} />
            </div>
          </div>
        ) : (
          <div className="columns-2 gap-2.5">
            {items.map((item, index) => {
              const isVideo = item.kind === "video";
              const showLoadedState = loaded[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    sound.tap();
                    setOpenIndex(index);
                  }}
                  aria-label={isVideo ? "Play video" : "Open photo"}
                  className="anim-tile-in group relative mb-2.5 block w-full break-inside-avoid overflow-hidden rounded-[18px] border border-white/10 bg-[#140D26] shadow-[0_8px_22px_rgba(4,2,12,0.45)] transition duration-300 hover:-translate-y-0.5 hover:border-[#E8B4CB]/45 active:scale-[0.97]"
                  style={{ animationDelay: `${Math.min(index, 11) * 0.05}s` }}
                >
                  {!showLoadedState && <div className="aspect-[3/4] w-full animate-pulse bg-[#241A3D]" />}
                  {isVideo && !item.preview ? (
                    <video
                      src={`${item.src}#t=0.1`}
                      preload="metadata"
                      muted
                      playsInline
                      onLoadedData={() => setLoaded((p) => ({ ...p, [item.key]: true }))}
                      className={`block h-auto w-full object-cover ${showLoadedState ? "" : "absolute inset-0 opacity-0"}`}
                      style={{ aspectRatio: "16 / 10" }}
                    />
                  ) : (
                    <img
                      src={item.preview ?? item.src}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      onLoad={() => setLoaded((p) => ({ ...p, [item.key]: true }))}
                      className={`block h-auto w-full transition duration-500 group-hover:scale-[1.02] ${
                        showLoadedState ? "opacity-100" : "absolute inset-0 opacity-0"
                      }`}
                    />
                  )}
                  {isVideo && (
                    <span className="absolute bottom-2 right-2 grid h-7 w-7 place-items-center rounded-full bg-black/55 text-[#FBF7FE] backdrop-blur">
                      <Play size={12} className="ml-0.5" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Discreet floating add button */}
      <button
        type="button"
        onClick={() => fileInput.current?.click()}
        disabled={progress !== null}
        aria-label="Add photos or videos"
        className="absolute bottom-5 right-4 z-20 grid h-12 w-12 place-items-center rounded-full border border-[#E8B4CB]/45 bg-gradient-to-br from-[#5D418A] to-[#8C64AE] text-white shadow-[0_8px_24px_rgba(93,65,138,0.55)] transition hover:brightness-110 active:scale-90 disabled:opacity-60"
      >
        <Plus size={22} />
      </button>
      <input
        ref={fileInput}
        type="file"
        accept="image/*,video/*"
        multiple
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
        onChange={(e) => handleFiles(e.target.files)}
      />

      {/* Viewer */}
      {openIndex !== null && items[openIndex] && (
        <MediaViewer
          items={items}
          startIndex={openIndex}
          onClose={() => setOpenIndex(null)}
          onDelete={(item) => setPendingDelete(item)}
        />
      )}

      {/* Delete confirmation */}
      {pendingDelete && (
        <div role="alertdialog" aria-modal="true" aria-label="Delete this photo?" className="anim-fade-soft absolute inset-0 z-40 flex items-end bg-[#05030A]/70 p-3 backdrop-blur-sm">
          <div className="glass-panel w-full rounded-3xl p-4 text-center">
            <p className="font-hand text-[24px] leading-tight text-[#FBF7FE]">Remove this from Pocket Garden?</p>
            <p className="mt-1 text-[12px] text-[#C6B3D8]">It's deleted from this phone. This can't be undone.</p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                disabled={deleting}
                className="flex-1 rounded-2xl border border-white/15 bg-white/5 py-2.5 text-[13px] font-semibold text-[#FBF7FE] transition active:scale-95 disabled:opacity-50"
              >
                Keep it
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="flex-1 rounded-2xl bg-gradient-to-r from-[#7A2E5B] to-[#B0457E] py-2.5 text-[13px] font-semibold text-white transition active:scale-95 disabled:opacity-60"
              >
                {deleting ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
