import {
  DEFAULT_LETTERS,
  DEFAULT_SETTINGS,
  GalleryMediaRecord,
  LettersState,
  MemoryRecord,
  PhoneSettings,
  StoredAudioRecord,
  StoredCoverRecord,
  StoredFlowerRecord,
  TrackDefinition,
} from "./types";

const DB_NAME = "PocketGardenVirtualPhoneDB";
// v1: memories, audioTracks, trackCovers, mysteryFlower
// v2: galleryMedia (imported photos and videos). Existing stores are kept as they are.
const DB_VERSION = 2;

const STORE_MEMORIES = "memories";
const STORE_AUDIO = "audioTracks";
const STORE_COVERS = "trackCovers";
const STORE_FLOWER = "mysteryFlower";
const STORE_GALLERY = "galleryMedia";

const LS_LETTERS_KEY = "pocket_garden_letters_v2";
const LS_SETTINGS_KEY = "pocket_garden_settings_v2";

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not supported in this browser."));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_MEMORIES)) {
        const memStore = db.createObjectStore(STORE_MEMORIES, { keyPath: "id" });
        memStore.createIndex("createdAt", "createdAt", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_AUDIO)) {
        db.createObjectStore(STORE_AUDIO, { keyPath: "trackId" });
      }
      if (!db.objectStoreNames.contains(STORE_COVERS)) {
        db.createObjectStore(STORE_COVERS, { keyPath: "trackId" });
      }
      if (!db.objectStoreNames.contains(STORE_FLOWER)) {
        db.createObjectStore(STORE_FLOWER, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_GALLERY)) {
        const gallery = db.createObjectStore(STORE_GALLERY, { keyPath: "id" });
        gallery.createIndex("fingerprint", "fingerprint", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error("Failed to open local storage database."));
    };
  });

  return dbPromise;
}

function runTx<T>(
  storeName: string,
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return openDB().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = executor(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error("Storage operation failed."));
      })
  );
}

/* ==================== MEMORIES (IndexedDB) ==================== */

export async function getAllMemories(): Promise<MemoryRecord[]> {
  const items = await runTx<MemoryRecord[]>(STORE_MEMORIES, "readonly", (store) => store.getAll());
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveMemory(record: MemoryRecord): Promise<void> {
  await runTx(STORE_MEMORIES, "readwrite", (store) => store.put(record));
}

export async function updateMemoryMeta(
  id: string,
  caption: string,
  date: string
): Promise<MemoryRecord | null> {
  const existing = await runTx<MemoryRecord | undefined>(STORE_MEMORIES, "readonly", (store) =>
    store.get(id)
  );
  if (!existing) return null;
  const updated: MemoryRecord = { ...existing, caption, date };
  await runTx(STORE_MEMORIES, "readwrite", (store) => store.put(updated));
  return updated;
}

export async function deleteMemory(id: string): Promise<void> {
  await runTx(STORE_MEMORIES, "readwrite", (store) => store.delete(id));
}

/* ==================== GALLERY MEDIA (IndexedDB, v2) ==================== */

/** Every imported photo or video, as an untouched Blob plus a small thumbnail. */
export async function getGalleryMedia(): Promise<GalleryMediaRecord[]> {
  const items = await runTx<GalleryMediaRecord[]>(STORE_GALLERY, "readonly", (store) => store.getAll());
  return items.sort((a, b) => (b.takenAt ?? b.createdAt) - (a.takenAt ?? a.createdAt));
}

export async function putGalleryMedia(record: GalleryMediaRecord): Promise<void> {
  await runTx(STORE_GALLERY, "readwrite", (store) => store.put(record));
}

export async function deleteGalleryMedia(id: string): Promise<void> {
  await runTx(STORE_GALLERY, "readwrite", (store) => store.delete(id));
}

/** Fingerprints (name|size|lastModified) of everything already imported, used to skip duplicates. */
export async function getGalleryFingerprints(): Promise<Set<string>> {
  const items = await runTx<GalleryMediaRecord[]>(STORE_GALLERY, "readonly", (store) => store.getAll());
  return new Set(items.map((item) => item.fingerprint));
}

/* ==================== AUDIO TRACKS (IndexedDB) ==================== */

export async function getAllAudioTracks(): Promise<StoredAudioRecord[]> {
  return runTx<StoredAudioRecord[]>(STORE_AUDIO, "readonly", (store) => store.getAll());
}

export async function saveAudioTrack(record: StoredAudioRecord): Promise<void> {
  await runTx(STORE_AUDIO, "readwrite", (store) => store.put(record));
}

export async function deleteAudioTrack(trackId: TrackDefinition["id"]): Promise<void> {
  await runTx(STORE_AUDIO, "readwrite", (store) => store.delete(trackId));
}

/* ==================== ALBUM COVERS (IndexedDB) ==================== */

export async function getAllCovers(): Promise<StoredCoverRecord[]> {
  return runTx<StoredCoverRecord[]>(STORE_COVERS, "readonly", (store) => store.getAll());
}

export async function saveCover(record: StoredCoverRecord): Promise<void> {
  await runTx(STORE_COVERS, "readwrite", (store) => store.put(record));
}

export async function deleteCover(trackId: TrackDefinition["id"]): Promise<void> {
  await runTx(STORE_COVERS, "readwrite", (store) => store.delete(trackId));
}

/* ==================== MYSTERY FLOWER (IndexedDB) ==================== */

export async function getMysteryFlower(): Promise<StoredFlowerRecord | undefined> {
  return runTx<StoredFlowerRecord | undefined>(STORE_FLOWER, "readonly", (store) =>
    store.get("main")
  );
}

export async function saveMysteryFlower(file: File): Promise<StoredFlowerRecord> {
  const record: StoredFlowerRecord = {
    id: "main",
    fileName: file.name,
    blob: file,
    mimeType: file.type || "image/jpeg",
    updatedAt: Date.now(),
  };
  await runTx(STORE_FLOWER, "readwrite", (store) => store.put(record));
  return record;
}

export async function deleteMysteryFlower(): Promise<void> {
  await runTx(STORE_FLOWER, "readwrite", (store) => store.delete("main"));
}

/* ==================== LETTERS & SETTINGS (localStorage) ==================== */

export function loadLettersState(): LettersState {
  try {
    const raw = localStorage.getItem(LS_LETTERS_KEY);
    if (!raw) return DEFAULT_LETTERS;
    const parsed = JSON.parse(raw) as Partial<LettersState>;
    return {
      secretUnlocked: Boolean(parsed.secretUnlocked),
      main: { ...DEFAULT_LETTERS.main, ...(parsed.main ?? {}) },
      secret: { ...DEFAULT_LETTERS.secret, ...(parsed.secret ?? {}) },
    };
  } catch {
    return DEFAULT_LETTERS;
  }
}

export function saveLettersState(state: LettersState): void {
  try {
    localStorage.setItem(LS_LETTERS_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors on private browsing
  }
}

export function loadPhoneSettings(): PhoneSettings {
  try {
    const raw = localStorage.getItem(LS_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<PhoneSettings>;
    return {
      lockGreeting: parsed.lockGreeting ?? DEFAULT_SETTINGS.lockGreeting,
      soundEnabled: parsed.soundEnabled ?? DEFAULT_SETTINGS.soundEnabled,
      startupAnimation: parsed.startupAnimation ?? DEFAULT_SETTINGS.startupAnimation,
      doNotDisturb: parsed.doNotDisturb ?? DEFAULT_SETTINGS.doNotDisturb,
      reduceMotion: parsed.reduceMotion ?? DEFAULT_SETTINGS.reduceMotion,
      letterNoticeCleared: parsed.letterNoticeCleared ?? DEFAULT_SETTINGS.letterNoticeCleared,
      trackNotes: {
        ...DEFAULT_SETTINGS.trackNotes,
        ...(parsed.trackNotes ?? {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function savePhoneSettings(settings: PhoneSettings): void {
  try {
    localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage error
  }
}
