import { useCallback, useEffect, useRef, useState } from "react";
import { getAllMemories, getGalleryMedia } from "../storage";
import { BUNDLED_PHOTOS, BUNDLED_VIDEOS } from "../gallerySeed";

export interface GalleryItem {
  key: string;
  kind: "photo" | "video";
  /** Full-resolution media (original file for imports, bundled file for built-in media). */
  src: string;
  /** Small preview image, when one exists. Null means the tile shows `src` directly. */
  preview: string | null;
  width: number;
  height: number;
  duration: number | null;
  origin: "bundled" | "imported" | "legacy";
  /** Only imported items can be deleted. Bundled files are part of the app. */
  deletable: boolean;
  /** IndexedDB id for deletion (imported: galleryMedia store; legacy: memories store). */
  recordId: string | null;
  sortTime: number;
}

function dateToTime(date: string): number {
  if (!date) return 0;
  const t = Date.parse(`${date}T12:00:00`);
  return Number.isNaN(t) ? 0 : t;
}

const BASE = import.meta.env.BASE_URL;

function bundledItems(): GalleryItem[] {
  const photos: GalleryItem[] = BUNDLED_PHOTOS.map((p) => ({
    key: p.id,
    kind: "photo",
    src: `${BASE}assets/images/${p.file}`,
    preview: null,
    width: 0,
    height: 0,
    duration: null,
    origin: "bundled",
    deletable: false,
    recordId: null,
    sortTime: dateToTime(p.date),
  }));
  const videos: GalleryItem[] = BUNDLED_VIDEOS.map((v) => ({
    key: v.id,
    kind: "video",
    src: `${BASE}assets/videos/${v.file}`,
    preview: null,
    width: 0,
    height: 0,
    duration: null,
    origin: "bundled",
    deletable: false,
    recordId: null,
    sortTime: dateToTime(v.date),
  }));
  return [...photos, ...videos];
}

/**
 * Loads everything in the Gallery: the bundled photos and videos, the media imported on this phone,
 * and any photos saved by earlier versions of the app. Object URLs are revoked when the list reloads.
 */
export function useGallery() {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const urlsRef = useRef<string[]>([]);

  const revokeUrls = () => {
    urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    urlsRef.current = [];
  };

  const makeUrl = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    urlsRef.current.push(url);
    return url;
  };

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [imported, legacy] = await Promise.all([
        getGalleryMedia().catch(() => null),
        getAllMemories().catch(() => null),
      ]);
      revokeUrls();

      const importedItems: GalleryItem[] = (imported ?? []).map((rec) => ({
        key: `imp-${rec.id}`,
        kind: rec.kind,
        src: makeUrl(rec.blob),
        preview: rec.thumb ? makeUrl(rec.thumb) : null,
        width: rec.width,
        height: rec.height,
        duration: rec.duration,
        origin: "imported",
        deletable: true,
        recordId: rec.id,
        sortTime: rec.takenAt ?? rec.createdAt,
      }));

      const legacyItems: GalleryItem[] = (legacy ?? []).map((rec) => ({
        key: `leg-${rec.id}`,
        kind: "photo",
        src: makeUrl(rec.blob),
        preview: null,
        width: 0,
        height: 0,
        duration: null,
        origin: "legacy",
        deletable: true,
        recordId: rec.id,
        sortTime: rec.createdAt,
      }));

      if (imported === null || legacy === null) {
        setError("Some saved media couldn't be read. Your files are still on this phone.");
      }

      const all = [...bundledItems(), ...importedItems, ...legacyItems].sort(
        (a, b) => b.sortTime - a.sortTime
      );
      setItems(all);
    } catch {
      setError("Your Gallery couldn't be opened. Storage may be unavailable in this browser.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
    return () => revokeUrls();
  }, [reload]);

  return { items, loading, error, reload };
}
