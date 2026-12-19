export type AppId =
  | "home"
  | "memories"
  | "letters"
  | "documents"
  | "music"
  | "mystery"
  | "calendar"
  | "youtube"
  | "camera"
  | "arcade"
  | "adventure"
  | "messages"
  | "settings"
  | "calculator"
  | "clock"
  | "circle"
  | "pixelgram"
  | "littlebird"
  | "universe";

/** An imported photo or video in the Gallery (stored in IndexedDB). */
export interface GalleryMediaRecord {
  id: string;
  kind: "photo" | "video";
  name: string;
  mimeType: string;
  /** The original file, stored untouched. */
  blob: Blob;
  /** Small JPEG preview (about 640 px on the long side), or null if one couldn't be made. */
  thumb: Blob | null;
  width: number;
  height: number;
  /** Seconds, videos only. */
  duration: number | null;
  size: number;
  /** name|size|lastModified, used to skip re-importing the same file. */
  fingerprint: string;
  /** File's own last-modified time (ms), used for ordering. */
  takenAt: number | null;
  createdAt: number;
}

export interface MemoryRecord {
  id: string;
  name: string;
  blob: Blob;
  mimeType: string;
  caption: string;
  date: string;
  createdAt: number;
}

export interface MemoryViewItem {
  id: string;
  name: string;
  url: string;
  caption: string;
  date: string;
  createdAt: number;
  builtin?: boolean;
}

export interface LetterEntry {
  id: "main" | "secret";
  title: string;
  subtitle: string;
  salutation: string;
  body: string;
  signature: string;
  dateLabel: string;
  fontStyle: "hand" | "type";
}

export interface LettersState {
  main: LetterEntry;
  secret: LetterEntry;
  secretUnlocked: boolean;
}

export interface TrackDefinition {
  id: "buko" | "about-you" | "palagi";
  title: string;
  artist: string;
  accentFrom: string;
  accentTo: string;
  defaultNote: string;
  artStyle: "buko" | "about-you" | "palagi";
  /** Official YouTube video ID (artist / label channel). Played through the YouTube embed. */
  youtubeId: string;
  /** Watch page on YouTube, used for the "Listen on YouTube" link. */
  sourceUrl: string;
}

export interface StoredAudioRecord {
  trackId: TrackDefinition["id"];
  fileName: string;
  blob: Blob;
  mimeType: string;
  updatedAt: number;
}

export interface StoredCoverRecord {
  trackId: TrackDefinition["id"];
  blob: Blob;
  mimeType: string;
  updatedAt: number;
}

export interface StoredFlowerRecord {
  id: "main";
  fileName: string;
  blob: Blob;
  mimeType: string;
  updatedAt: number;
}

export interface PhoneSettings {
  lockGreeting: string;
  soundEnabled: boolean;
  trackNotes: Record<TrackDefinition["id"], string>;
  /** Cinematic power-on on load and restart. Off: the phone wakes straight to the lock screen. */
  startupAnimation: boolean;
  /** Mutes sound effects and hides notifications inside Pocket Garden. Music keeps playing. */
  doNotDisturb: boolean;
  /** In-app choice that cuts motion down to fades, on top of the device setting. */
  reduceMotion: boolean;
  /** The letter notice was cleared from Quick Settings. */
  letterNoticeCleared: boolean;
}

export const PLAYLIST: TrackDefinition[] = [
  {
    id: "buko",
    title: "Buko",
    artist: "Jireh Lim",
    accentFrom: "#3D2A5E",
    accentTo: "#8A6BAE",
    defaultNote: "every line feels like a promise i want to keep for a long, long time.",
    artStyle: "buko",
    youtubeId: "5bbiaO8MGoM",
    sourceUrl: "https://www.youtube.com/watch?v=5bbiaO8MGoM",
  },
  {
    id: "about-you",
    title: "About You",
    artist: "The 1975",
    accentFrom: "#1E2642",
    accentTo: "#7289B8",
    defaultNote: "late-night skies, soft static, and somehow my thoughts always find their way back to you.",
    artStyle: "about-you",
    youtubeId: "tGv7CUutzqU",
    sourceUrl: "https://www.youtube.com/watch?v=tGv7CUutzqU",
  },
  {
    id: "palagi",
    title: "Palagi",
    artist: "TJ Monterde",
    accentFrom: "#46254A",
    accentTo: "#C98AA6",
    defaultNote: "still you, in every ordinary morning and every quiet evening. palagi.",
    artStyle: "palagi",
    youtubeId: "v82VtUUGFqk",
    sourceUrl: "https://www.youtube.com/watch?v=v82VtUUGFqk",
  },
];

export const MYSTERY_MAIN_MESSAGE =
  "If I could give you a garden, I'd choose purple tulips. Not because they're perfect, but because even the smallest flower can make an ordinary day feel softer. I hope you remember that you deserve gentle things, too.";

export const MYSTERY_SECRET_MESSAGE =
  "And if you ever wonder where you belong, I hope you remember this: There will always be a little place in my world where your name feels like home. I choose you. Still you, always you. ♡";

export const DEFAULT_FLOWER_URL = `${import.meta.env.BASE_URL}flower.jpg`;

export const DEFAULT_LETTERS: LettersState = {
  secretUnlocked: false,
  main: {
    id: "main",
    title: "For You, On Any Ordinary Day",
    subtitle: "kept carefully in this pocket",
    salutation: "My dearest love,",
    body: `I made this little virtual phone for you because sometimes a single message isn't enough to hold how much I care about you.

I wanted you to have a quiet little corner of the world that belongs completely to us — a place where you can open your memories, listen to the songs that remind me of you, and read words I meant with my whole heart.

You probably don't realize how gently you change my days just by being in them. The small conversations, the way you laugh when you're really happy, even the quiet moments when neither of us has to say anything — those are my favorite things.

When life feels heavy or rushed, I hope you can open this tiny garden and remember that you are deeply loved, noticed, and appreciated for everything that you are.

Thank you for being my safe place, my favorite person, and the softest part of every day.`,
    signature: "Always yours, with all my heart ♡",
    dateLabel: "kept forever",
    fontStyle: "hand",
  },
  secret: {
    id: "secret",
    title: "Sealed Under Starlight",
    subtitle: "for the one who found the stars",
    salutation: "Hey, you found it,",
    body: `If you're reading this, you took the time to touch the stars and unlock the secret letter I hid here just for you.

Here is the honest truth I carry with me every single day: loving you is the easiest, most natural thing I have ever done. Not just on big milestones or picture-perfect days, but on tired Tuesdays, quiet nights, and all the little in-between hours.

No matter how busy the world gets, my heart always knows where to come back to. It comes back to you.

Keep this little phone whenever you want a reminder: you are never hard to love, you are never too much, and I am so endlessly grateful that it's you.`,
    signature: "Still you, always you ♡",
    dateLabel: "secret note · unlocked",
    fontStyle: "type",
  },
};

export const DEFAULT_SETTINGS: PhoneSettings = {
  lockGreeting: "a little world i kept for you ♡",
  soundEnabled: true,
  trackNotes: {
    buko: PLAYLIST[0].defaultNote,
    "about-you": PLAYLIST[1].defaultNote,
    palagi: PLAYLIST[2].defaultNote,
  },
  startupAnimation: true,
  doNotDisturb: false,
  reduceMotion: false,
  letterNoticeCleared: false,
};

/** What the Lock Screen and Home Screen need to show a now-playing card. */
export interface NowPlayingSummary {
  title: string;
  artist: string;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onNext: () => void;
}
