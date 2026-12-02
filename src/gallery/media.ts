import { getGalleryFingerprints, putGalleryMedia } from "../storage";
import type { GalleryMediaRecord } from "../types";

/*
 * Import pipeline for the Gallery.
 * - Originals are stored untouched as Blobs in IndexedDB (never Base64, never re-encoded).
 * - Small JPEG thumbnails are generated for fast grids.
 * - Nothing is uploaded anywhere: everything stays on this device.
 */

const THUMB_MAX_SIDE = 640;
const THUMB_QUALITY = 0.85;
const VIDEO_FRAME_TIMEOUT_MS = 8000;

export interface ImportProgress {
  done: number;
  total: number;
  currentName: string;
}

export interface ImportSummary {
  added: number;
  skippedDuplicates: number;
  failed: Array<{ name: string; reason: string }>;
}

export function isSupportedFile(file: File): "photo" | "video" | null {
  if (file.type.startsWith("image/")) return "photo";
  if (file.type.startsWith("video/")) return "video";
  // Some phones report an empty MIME type for MOV/HEIC: fall back to the extension.
  const ext = file.name.toLowerCase().split(".").pop() ?? "";
  if (["jpg", "jpeg", "png", "webp", "gif", "heic", "heif"].includes(ext)) return "photo";
  if (["mp4", "mov", "m4v", "webm", "3gp"].includes(ext)) return "video";
  return null;
}

export function fingerprintOf(file: File): string {
  return `${file.name}|${file.size}|${file.lastModified}`;
}

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function canvasToJpeg(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", THUMB_QUALITY));
}

function fitSize(w: number, h: number): { w: number; h: number } {
  const scale = Math.min(1, THUMB_MAX_SIDE / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
}

/** Decodes a photo and returns its size and a JPEG thumbnail. */
async function readPhoto(file: File): Promise<{ width: number; height: number; thumb: Blob | null }> {
  let source: ImageBitmap | HTMLImageElement;
  let width: number;
  let height: number;
  let objectUrl: string | null = null;

  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    source = bitmap;
    width = bitmap.width;
    height = bitmap.height;
  } catch {
    // Older Safari builds: decode through an <img> element instead.
    objectUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("decode"));
      el.src = objectUrl as string;
    });
    source = img;
    width = img.naturalWidth;
    height = img.naturalHeight;
  }

  let thumb: Blob | null = null;
  try {
    const fit = fitSize(width, height);
    const canvas = document.createElement("canvas");
    canvas.width = fit.w;
    canvas.height = fit.h;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(source as CanvasImageSource, 0, 0, fit.w, fit.h);
      thumb = await canvasToJpeg(canvas);
    }
  } finally {
    if ("close" in source) source.close();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
  return { width, height, thumb };
}

/** Reads a video's size and duration, and grabs one frame for the thumbnail. */
async function readVideo(
  file: File
): Promise<{ width: number; height: number; duration: number | null; thumb: Blob | null }> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.preload = "auto";
  video.muted = true;
  video.playsInline = true;
  video.src = url;

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("This video format can't be read on this device."));
    });

    const width = video.videoWidth || 16;
    const height = video.videoHeight || 9;
    const duration = Number.isFinite(video.duration) ? video.duration : null;

    let thumb: Blob | null = null;
    try {
      const target = duration && duration > 1 ? Math.min(1, duration * 0.1) : 0;
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(resolve, VIDEO_FRAME_TIMEOUT_MS);
        video.onseeked = () => {
          window.clearTimeout(timer);
          resolve();
        };
        video.currentTime = target;
      });
      const fit = fitSize(width, height);
      const canvas = document.createElement("canvas");
      canvas.width = fit.w;
      canvas.height = fit.h;
      const ctx = canvas.getContext("2d");
      if (ctx && video.readyState >= 2) {
        ctx.drawImage(video, 0, 0, fit.w, fit.h);
        thumb = await canvasToJpeg(canvas);
      }
    } catch {
      thumb = null; // A missing preview is fine: the tile shows a pixel placeholder.
    }
    return { width, height, duration, thumb };
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

function describeError(err: unknown): string {
  if (err instanceof DOMException && err.name === "QuotaExceededError") {
    return "Not enough storage left on this phone.";
  }
  if (err instanceof Error && err.message) return err.message;
  return "This file couldn't be saved.";
}

/**
 * Imports the chosen files into the Gallery.
 * Duplicates (same name, size, and modified time) are skipped. Each file is handled on its own,
 * so one bad file never stops the others.
 */
export async function importGalleryFiles(
  files: File[],
  onProgress?: (p: ImportProgress) => void
): Promise<ImportSummary> {
  const summary: ImportSummary = { added: 0, skippedDuplicates: 0, failed: [] };
  if (files.length === 0) return summary;

  // Ask the browser to keep this site's data (no-op if already granted or unsupported).
  try {
    await navigator.storage?.persist?.();
  } catch {
    /* ignore: persistence is a best-effort hint */
  }

  let known: Set<string>;
  try {
    known = await getGalleryFingerprints();
  } catch {
    summary.failed.push({ name: "Gallery", reason: "Local storage isn't available in this browser." });
    return summary;
  }

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    onProgress?.({ done: i, total: files.length, currentName: file.name });

    const kind = isSupportedFile(file);
    if (!kind) {
      summary.failed.push({ name: file.name, reason: "Only photos and videos can be added." });
      continue;
    }
    const fingerprint = fingerprintOf(file);
    if (known.has(fingerprint)) {
      summary.skippedDuplicates++;
      continue;
    }

    try {
      let meta: { width: number; height: number; duration: number | null; thumb: Blob | null };
      if (kind === "photo") {
        const p = await readPhoto(file);
        meta = { ...p, duration: null };
      } else {
        meta = await readVideo(file);
      }

      const record: GalleryMediaRecord = {
        id: newId(),
        kind,
        name: file.name,
        mimeType: file.type || (kind === "photo" ? "image/jpeg" : "video/mp4"),
        blob: file,
        thumb: meta.thumb,
        width: meta.width,
        height: meta.height,
        duration: meta.duration,
        size: file.size,
        fingerprint,
        takenAt: Number.isFinite(file.lastModified) ? file.lastModified : null,
        createdAt: Date.now(),
      };
      await putGalleryMedia(record);
      known.add(fingerprint);
      summary.added++;
    } catch (err) {
      summary.failed.push({ name: file.name, reason: describeError(err) });
    }
  }

  onProgress?.({ done: files.length, total: files.length, currentName: "" });
  return summary;
}
