/** Notes are saved in this browser. Each note keeps its own timestamps so the list can sort by recency. */

export interface NoteRecord {
  id: string;
  title: string;
  body: string;
  createdAt: number;
  updatedAt: number;
}

export const NOTES_KEY = "pg:notes:v1";
const MAX_TITLE = 80;
const MAX_BODY = 8000;

const isNote = (v: unknown): v is NoteRecord => {
  if (!v || typeof v !== "object") return false;
  const n = v as Partial<NoteRecord>;
  return (
    typeof n.id === "string" &&
    typeof n.title === "string" &&
    typeof n.body === "string" &&
    typeof n.createdAt === "number" &&
    typeof n.updatedAt === "number"
  );
};

/** Reads saved notes, skipping anything malformed rather than failing the whole list. Newest first. */
export function loadNotes(): NoteRecord[] {
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isNote).sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function saveNotes(notes: NoteRecord[]): void {
  try {
    localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
  } catch {
    // Storage full or blocked: the notes stay on screen for this visit.
  }
}

export function createNote(now = Date.now()): NoteRecord {
  return {
    id: `note-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    title: "",
    body: "",
    createdAt: now,
    updatedAt: now,
  };
}

export function updateNote(notes: NoteRecord[], id: string, patch: { title?: string; body?: string }, now = Date.now()): NoteRecord[] {
  return notes
    .map((n) =>
      n.id === id
        ? {
            ...n,
            title: patch.title !== undefined ? patch.title.slice(0, MAX_TITLE) : n.title,
            body: patch.body !== undefined ? patch.body.slice(0, MAX_BODY) : n.body,
            updatedAt: now,
          }
        : n
    )
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export const removeNote = (notes: NoteRecord[], id: string): NoteRecord[] => notes.filter((n) => n.id !== id);

/** Case-insensitive search over title and body. An empty query returns everything. */
export function searchNotes(notes: NoteRecord[], query: string): NoteRecord[] {
  const q = query.trim().toLowerCase();
  if (!q) return notes;
  return notes.filter((n) => n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q));
}

export const wordCount = (text: string): number => (text.trim() ? text.trim().split(/\s+/).length : 0);
