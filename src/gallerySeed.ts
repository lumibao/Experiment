/* ============================================================
   BUNDLED GALLERY MEDIA
   Files live in public/assets/images/ and public/assets/videos/.
   Only the file names and the order-by date are kept here.
   The Gallery shows no captions, dates, or labels.
   ============================================================ */
export interface BundledPhoto {
  id: string;
  file: string;
  /** YYYY-MM-DD used only to order the gallery; "" when unknown. */
  date: string;
}

export interface BundledVideo {
  id: string;
  file: string;
  date: string;
}

export const BUNDLED_PHOTOS: BundledPhoto[] = [
  { id: "photo-01", file: "photo-01.jpg", date: "2026-11-27" },
  { id: "photo-02", file: "photo-02.jpg", date: "2026-11-13" },
  { id: "photo-03", file: "photo-03.jpg", date: "2026-11-01" },
  { id: "photo-04", file: "photo-04.jpg", date: "" },
  { id: "photo-05", file: "photo-05.webp", date: "2026-10-14" },
  { id: "photo-06", file: "photo-06.jpg", date: "2026-10-09" },
  { id: "photo-07", file: "photo-07.jpg", date: "2026-10-03" },
  { id: "photo-08", file: "photo-08.jpg", date: "2026-10-03" },
  { id: "photo-09", file: "photo-09.jpg", date: "" },
  { id: "photo-10", file: "photo-10.jpg", date: "" },
  { id: "photo-11", file: "photo-11.jpg", date: "2026-12-02" },
];

export const BUNDLED_VIDEOS: BundledVideo[] = [
  { id: "video-01", file: "video-01.mp4", date: "" },
  { id: "video-02", file: "video-02.mp4", date: "" },
  { id: "video-03", file: "video-03.mp4", date: "" },
  { id: "video-04", file: "video-04.mp4", date: "" },
  { id: "video-05", file: "video-05.mp4", date: "" },
];
