import { PIXEL_PHOTOS } from "./pixelgramData";

/** Everything done in Pixelgram on this phone. Saved locally; nothing is posted anywhere. */

export const PIXELGRAM_KEY = "pg:pixelgram:v1";
export const MAX_CAPTION = 120;
export const MAX_COMMENT = 160;

export interface PixelComment {
  id: string;
  photoId: string;
  text: string;
  createdAt: number;
}

export interface PixelgramState {
  version: 1;
  liked: string[];
  captions: Record<string, string>;
  comments: PixelComment[];
  /** Photos the owner has opened fully; they fill the Pixel Collection. */
  viewed: string[];
  storiesSeen: string[];
}

export const emptyPixelgram = (): PixelgramState => ({
  version: 1,
  liked: [],
  captions: {},
  comments: [],
  viewed: [],
  storiesSeen: [],
});

const KNOWN = new Set(PIXEL_PHOTOS.map((p) => p.id));
const strList = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && KNOWN.has(x)) : []);

export function loadPixelgram(raw: string | null): PixelgramState {
  if (!raw) return emptyPixelgram();
  try {
    const p = JSON.parse(raw) as Partial<PixelgramState>;
    const captions: Record<string, string> = {};
    if (p.captions && typeof p.captions === "object") {
      for (const [k, v] of Object.entries(p.captions)) {
        if (KNOWN.has(k) && typeof v === "string" && v.trim()) captions[k] = v.slice(0, MAX_CAPTION);
      }
    }
    const comments = Array.isArray(p.comments)
      ? p.comments.filter((c): c is PixelComment => !!c && typeof c.id === "string" && KNOWN.has(c.photoId) && typeof c.text === "string")
      : [];
    return { version: 1, liked: strList(p.liked), captions, comments, viewed: strList(p.viewed), storiesSeen: strList(p.storiesSeen) };
  } catch {
    return emptyPixelgram();
  }
}

export function toggleLike(state: PixelgramState, photoId: string): PixelgramState {
  if (!KNOWN.has(photoId)) return state;
  const liked = state.liked.includes(photoId) ? state.liked.filter((id) => id !== photoId) : [...state.liked, photoId];
  return { ...state, liked };
}

export function addComment(state: PixelgramState, photoId: string, text: string, now: number): PixelgramState {
  const clean = text.trim().slice(0, MAX_COMMENT);
  if (!clean || !KNOWN.has(photoId)) return state;
  return { ...state, comments: [...state.comments, { id: `c-${now.toString(36)}`, photoId, text: clean, createdAt: now }] };
}

export function setCaption(state: PixelgramState, photoId: string, text: string): PixelgramState {
  if (!KNOWN.has(photoId)) return state;
  const clean = text.trim().slice(0, MAX_CAPTION);
  const captions = { ...state.captions };
  if (clean) captions[photoId] = clean;
  else delete captions[photoId];
  return { ...state, captions };
}

export function markViewed(state: PixelgramState, photoId: string): PixelgramState {
  if (!KNOWN.has(photoId) || state.viewed.includes(photoId)) return state;
  return { ...state, viewed: [...state.viewed, photoId] };
}

export function markStorySeen(state: PixelgramState, photoId: string): PixelgramState {
  if (!KNOWN.has(photoId) || state.storiesSeen.includes(photoId)) return state;
  return { ...state, storiesSeen: [...state.storiesSeen, photoId] };
}

export const collectedCount = (state: PixelgramState) => state.viewed.length;

/** Saves to this browser only. A full storage quota never breaks the app; it just stops saving. */
export function saveState(state: PixelgramState): void {
  try {
    localStorage.setItem(PIXELGRAM_KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: changes last for this visit.
  }
}
