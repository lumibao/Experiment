import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Trash2, X } from "lucide-react";
import type { GalleryItem } from "./useGallery";
import { VideoPlayer } from "./VideoPlayer";

interface MediaViewerProps {
  items: GalleryItem[];
  startIndex: number;
  onClose: () => void;
  onDelete: (item: GalleryItem) => void;
}

const SWIPE_PX = 60;
const MAX_SCALE = 4;

/**
 * Full-screen viewer. Photos: swipe to move, pinch or double-tap to zoom.
 * Videos open in the video player with the pixel opening.
 */
export function MediaViewer({ items, startIndex, onClose, onDelete }: MediaViewerProps) {
  const [index, setIndex] = useState(startIndex);
  const [closing, setClosing] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [animating, setAnimating] = useState(true);

  const gesture = useRef<{
    startX: number;
    startY: number;
    lastTap: number;
    pinchDist: number;
    pinchScale: number;
    panStart: { x: number; y: number };
    mode: "none" | "swipe" | "pan" | "pinch";
  }>({ startX: 0, startY: 0, lastTap: 0, pinchDist: 0, pinchScale: 1, panStart: { x: 0, y: 0 }, mode: "none" });

  const item = items[index];

  const requestClose = () => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(onClose, 220);
  };

  const go = (dir: -1 | 1) => {
    if (items.length < 2) return;
    setAnimating(true);
    setIndex((cur) => (cur + dir + items.length) % items.length);
    setScale(1);
    setPan({ x: 0, y: 0 });
    setDragX(0);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (item?.kind === "video") return; // the video player handles its own keys
      if (e.key === "Escape") requestClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item, closing, items.length]);

  useEffect(() => {
    const t = window.setTimeout(() => setAnimating(false), 380);
    return () => window.clearTimeout(t);
  }, [index]);

  const touchDistance = (t: React.TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

  const onTouchStart = (e: React.TouchEvent) => {
    const g = gesture.current;
    setAnimating(false);
    if (e.touches.length === 2) {
      g.mode = "pinch";
      g.pinchDist = touchDistance(e.touches);
      g.pinchScale = scale;
      return;
    }
    const t = e.touches[0];
    g.startX = t.clientX;
    g.startY = t.clientY;
    g.panStart = { ...pan };
    g.mode = scale > 1 ? "pan" : "swipe";
  };

  const onTouchMove = (e: React.TouchEvent) => {
    const g = gesture.current;
    if (g.mode === "pinch" && e.touches.length === 2) {
      const next = Math.min(MAX_SCALE, Math.max(1, (g.pinchScale * touchDistance(e.touches)) / g.pinchDist));
      setScale(next);
      return;
    }
    const t = e.touches[0];
    if (!t) return;
    const dx = t.clientX - g.startX;
    const dy = t.clientY - g.startY;
    if (g.mode === "pan") {
      setPan({ x: g.panStart.x + dx, y: g.panStart.y + dy });
    } else if (g.mode === "swipe") {
      setDragX(dx);
    }
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    const g = gesture.current;
    if (g.mode === "pinch") {
      if (scale < 1.05) {
        setScale(1);
        setPan({ x: 0, y: 0 });
      }
      g.mode = "none";
      return;
    }
    if (g.mode === "swipe") {
      const changed = e.changedTouches[0];
      const dx = changed ? changed.clientX - g.startX : dragX;
      if (Math.abs(dx) > SWIPE_PX) go(dx < 0 ? 1 : -1);
      else {
        setDragX(0);
        setAnimating(true);
      }
    }
    // Double-tap toggles zoom.
    const now = Date.now();
    if (g.mode !== "pan" && now - g.lastTap < 300) {
      setAnimating(true);
      if (scale > 1) {
        setScale(1);
        setPan({ x: 0, y: 0 });
      } else {
        setScale(2.4);
      }
      g.lastTap = 0;
    } else {
      g.lastTap = now;
    }
    g.mode = "none";
  };

  if (!item) return null;

  if (item.kind === "video") {
    return (
      <div className={`absolute inset-0 z-30 ${closing ? "opacity-0 transition-opacity duration-200" : ""}`}>
        <VideoPlayer key={item.key} src={item.src} title="video" onClose={requestClose} />
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Photo viewer"
      className={`absolute inset-0 z-30 flex flex-col bg-[#05030A]/97 backdrop-blur-sm transition-opacity duration-200 ${
        closing ? "opacity-0" : "opacity-100"
      }`}
    >
      {/* Top bar */}
      <div className="relative z-10 flex shrink-0 items-center justify-between px-3 pb-2 pt-3">
        <span className="font-vt text-[16px] text-[#F3E6C8]/90 tabular-nums">
          {items.length > 1 ? `${index + 1} / ${items.length}` : ""}
        </span>
        <div className="flex items-center gap-2">
          {item.deletable && (
            <button
              type="button"
              onClick={() => onDelete(item)}
              aria-label="Delete this photo"
              className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-[#F2C6DC] transition hover:bg-white/20 active:scale-90"
            >
              <Trash2 size={16} />
            </button>
          )}
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close photo"
            className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-[#FBF7FE] transition hover:bg-white/20 active:scale-90"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Photo stage */}
      <div
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onClick={(e) => {
          if (e.target === e.currentTarget && scale === 1) requestClose();
        }}
        style={{ touchAction: "none" }}
      >
        <img
          key={item.key}
          src={item.src}
          alt="Photo"
          draggable={false}
          decoding="async"
          className={`anim-viewer-zoom max-h-full max-w-full select-none object-contain ${
            animating ? "transition-transform duration-300" : ""
          }`}
          style={{
            transform: `translate(${dragX + (scale > 1 ? pan.x : 0)}px, ${scale > 1 ? pan.y : 0}px) scale(${scale})`,
            transition: animating ? undefined : "none",
          }}
        />
      </div>

      {/* Previous / next (desktop and keyboard; swipe works on touch) */}
      {items.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Previous photo"
            className="absolute left-2 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-[#FBF7FE] backdrop-blur transition hover:bg-black/60 active:scale-90 sm:grid"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Next photo"
            className="absolute right-2 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-[#FBF7FE] backdrop-blur transition hover:bg-black/60 active:scale-90 sm:grid"
          >
            <ChevronRight size={18} />
          </button>
        </>
      )}

      {/* Dots (only when there's more than one photo) */}
      {items.length > 1 && items.length <= 24 && (
        <div className="flex shrink-0 justify-center gap-1.5 pb-6 pt-2" aria-hidden="true">
          {items.map((it, i) => (
            <span
              key={it.key}
              className={`block h-1.5 rounded-full transition-all duration-300 ${
                i === index ? "w-4 bg-[#E8B4CB]" : "w-1.5 bg-white/25"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
