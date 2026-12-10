/**
 * Pixelgram: a grid of pixel-art versions of our photos. Only the pixelated derivatives in
 * assets/pixel are used here; the original photos stay in the gallery untouched.
 *
 * Captions are empty by default. Nothing here claims a real event; the owner can write captions
 * in the app, and those stay on this phone.
 */

export const PIXEL_BASE = "assets/pixel/";

export interface PixelPhoto {
  id: string;
  file: string;
  /** Like count before anyone on this phone liked it. Set so the grid feels lived in. */
  baseLikes: number;
}

export const PIXEL_PHOTOS: PixelPhoto[] = Array.from({ length: 10 }, (_, i) => {
  const n = String(i + 1).padStart(2, "0");
  return { id: `pg-${n}`, file: `pix-${n}.png`, baseLikes: 14 + ((i * 7) % 23) };
});

export const PIXELGRAM_OWNER = {
  id: "hatsuki",
  name: "Hatsuki",
  handle: "@hatsuki",
  bio: "Pixel edition. Only the pictures of us live here.",
} as const;

export const PIXELGRAM_YOU = { id: "you", name: "You" } as const;

/** Stories: each is one pixel photo, shown full screen for a few seconds. */
export const PIXEL_STORIES: string[] = PIXEL_PHOTOS.slice(0, 5).map((p) => p.id);

/** Highlights are collections of photos the owner keeps pinned. */
export const PIXEL_HIGHLIGHTS: Array<{ id: string; title: string; photos: string[] }> = [
  { id: "hl-1", title: "First set", photos: ["pg-01", "pg-02", "pg-03", "pg-04"] },
  { id: "hl-2", title: "Second set", photos: ["pg-05", "pg-06", "pg-07"] },
  { id: "hl-3", title: "Last set", photos: ["pg-08", "pg-09", "pg-10"] },
];

export const PIXEL_ALBUMS: Array<{ id: string; title: string; photos: string[] }> = [
  { id: "al-1", title: "Pixel album A", photos: PIXEL_PHOTOS.slice(0, 5).map((p) => p.id) },
  { id: "al-2", title: "Pixel album B", photos: PIXEL_PHOTOS.slice(5).map((p) => p.id) },
];

export const photoById = (id: string) => PIXEL_PHOTOS.find((p) => p.id === id);
export const photoUrl = (photo: PixelPhoto) => `${import.meta.env.BASE_URL}${PIXEL_BASE}${photo.file}`;
