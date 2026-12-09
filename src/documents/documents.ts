import type { LetterEntry } from "../types";

/**
 * A reusable in-app document model. Documents are not DOCX or PDF files: they are rendered
 * by the Documents app, so the list shows no file extension.
 */
export type BlockKind = "salutation" | "body" | "signature";

export interface DocBlock {
  kind: BlockKind;
  text: string;
}

export interface DocPage {
  blocks: DocBlock[];
}

export interface PocketDocument {
  id: string;
  /** Hidden until unlocked through its link. Hidden documents never appear in the list. */
  secret?: boolean;
  name: string;
  typeLabel: string;
  letterTitle: string;
  dateLabel: string;
  pages: DocPage[];
}

/** Characters per page. Tuned so a page reads comfortably on a phone without scrolling much. */
const PAGE_BUDGET = 640;

function sentences(text: string): string[] {
  const parts = text.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g);
  return parts ? parts.map((s) => s.trim()).filter(Boolean) : [text];
}

/** Packs blocks into pages. Long paragraphs are split at sentence ends, never mid-sentence. */
export function paginate(blocks: DocBlock[], budget = PAGE_BUDGET): DocPage[] {
  const pages: DocPage[] = [];
  let current: DocBlock[] = [];
  let used = 0;
  const push = (block: DocBlock) => {
    if (current.length > 0 && used + block.text.length > budget) {
      pages.push({ blocks: current });
      current = [];
      used = 0;
    }
    current.push(block);
    used += block.text.length;
  };
  for (const block of blocks) {
    if (block.text.length <= budget) {
      push(block);
      continue;
    }
    let chunk = "";
    for (const sentence of sentences(block.text)) {
      if (chunk && chunk.length + sentence.length > budget) {
        push({ kind: block.kind, text: chunk });
        chunk = "";
      }
      chunk = chunk ? `${chunk} ${sentence}` : sentence;
    }
    if (chunk) push({ kind: block.kind, text: chunk });
  }
  if (current.length > 0) pages.push({ blocks: current });
  return pages;
}

/** The anniversary letter, built from the existing letter text. Nothing is rewritten. */
export function buildAnniversaryLetter(letter: LetterEntry): PocketDocument {
  const paragraphs = letter.body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const blocks: DocBlock[] = [
    { kind: "salutation", text: letter.salutation },
    ...paragraphs.map((text) => ({ kind: "body" as const, text })),
    { kind: "signature", text: letter.signature },
  ];
  return {
    id: "anniversary-letter",
    name: "Our Anniversary Letter",
    typeLabel: "In-app document",
    letterTitle: letter.title,
    dateLabel: letter.dateLabel,
    pages: paginate(blocks),
  };
}

export const DOCUMENTS_KEY = "pg:documents:v1";
const CORRUPT_BACKUP_KEY = "pg:documents:v1:corrupt-backup";
export const DOCUMENTS_VERSION = 1;

export interface DocumentsState {
  version: number;
  favorites: string[];
  /** Bookmarked page index per document. */
  bookmarks: Record<string, number>;
  /** Last page read per document, so reading resumes where it stopped. */
  lastPage: Record<string, number>;
  /** When each document was first added to the archive (ms). */
  addedAt: Record<string, number>;
  theme: "paper" | "night";
  /** Secret documents that a link has unlocked. Only these ever appear in the list. */
  secretUnlocked: string[];
}

export function defaultDocumentsState(): DocumentsState {
  return { version: DOCUMENTS_VERSION, favorites: [], bookmarks: {}, lastPage: {}, addedAt: {}, theme: "paper", secretUnlocked: [] };
}

const isNumberRecord = (v: unknown): v is Record<string, number> =>
  !!v && typeof v === "object" && !Array.isArray(v) && Object.values(v as object).every((x) => typeof x === "number");

/**
 * Reads saved reading state. Older saves without a version field are migrated forward (missing fields
 * take defaults). Unreadable data is copied to a backup key before being replaced, never silently lost.
 */
export function loadDocumentsState(): DocumentsState {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(DOCUMENTS_KEY);
    if (!raw) return defaultDocumentsState();
    const parsed = JSON.parse(raw) as Partial<DocumentsState>;
    return {
      version: DOCUMENTS_VERSION,
      favorites: Array.isArray(parsed.favorites)
        ? parsed.favorites.filter((x): x is string => typeof x === "string")
        : [],
      bookmarks: isNumberRecord(parsed.bookmarks) ? parsed.bookmarks : {},
      lastPage: isNumberRecord(parsed.lastPage) ? parsed.lastPage : {},
      addedAt: isNumberRecord(parsed.addedAt) ? parsed.addedAt : {},
      theme: parsed.theme === "night" ? "night" : "paper",
      secretUnlocked: Array.isArray(parsed.secretUnlocked)
        ? parsed.secretUnlocked.filter((x): x is string => typeof x === "string")
        : [],
    };
  } catch {
    if (raw) {
      try {
        localStorage.setItem(CORRUPT_BACKUP_KEY, raw);
      } catch {
        // Storage full or blocked: nothing more can be done here.
      }
    }
    return defaultDocumentsState();
  }
}

export function saveDocumentsState(state: DocumentsState): void {
  try {
    localStorage.setItem(DOCUMENTS_KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: reading still works for this visit.
  }
}

/**
 * Unlocks a secret document. Only the link in the Messages thread calls this. The unlock is saved
 * and is idempotent, so replaying the messages never adds a second copy.
 */
export function unlockSecretDocument(id: string): DocumentsState {
  const state = loadDocumentsState();
  if (state.secretUnlocked.includes(id)) return state;
  const next = { ...state, secretUnlocked: [...state.secretUnlocked, id] };
  saveDocumentsState(next);
  return next;
}

/** What the Documents list may show: every normal document, plus secret ones that were unlocked. */
export function visibleDocuments(all: PocketDocument[], state: DocumentsState): PocketDocument[] {
  return all.filter((d) => !d.secret || state.secretUnlocked.includes(d.id));
}
