import { useMemo, useState } from "react";
import { ArrowLeft, Plus, Search, Trash2 } from "lucide-react";
import { sound } from "../sound";
import { PixelNotesIcon } from "../components/PixelArt";
import {
  createNote,
  loadNotes,
  removeNote,
  saveNotes,
  searchNotes,
  updateNote,
  wordCount,
  type NoteRecord,
} from "./notesStore";

interface NotesAppProps {
  onBack: () => void;
}

const dateLabel = (ts: number) =>
  new Date(ts).toLocaleDateString([], { month: "short", day: "numeric" });

/** Notes: a list you can search, and an editor that saves as you type. Deleting asks once more. */
export function NotesApp({ onBack }: NotesAppProps) {
  const [notes, setNotes] = useState<NoteRecord[]>(() => loadNotes());
  const [openId, setOpenId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [confirming, setConfirming] = useState(false);

  // Every change goes through here so the list and storage never disagree.
  const commit = (next: NoteRecord[]) => {
    setNotes(next);
    saveNotes(next);
  };

  const visible = useMemo(() => searchNotes(notes, query), [notes, query]);
  const open = notes.find((n) => n.id === openId) ?? null;

  const newNote = () => {
    const note = createNote();
    commit([note, ...notes]);
    setConfirming(false);
    setOpenId(note.id);
    sound.tap();
  };

  const edit = (patch: { title?: string; body?: string }) => {
    if (!open) return;
    commit(updateNote(notes, open.id, patch));
  };

  const deleteOpen = () => {
    if (!open) return;
    if (!confirming) {
      setConfirming(true);
      return;
    }
    commit(removeNote(notes, open.id));
    setOpenId(null);
    setConfirming(false);
    sound.tap();
  };

  if (open) {
    return (
      <div className="flex h-full min-h-0 flex-col bg-[#F7F1E4] text-[#2A2030]">
        <header className="flex items-center justify-between px-4 pb-2 pt-3">
          <button
            type="button"
            onClick={() => {
              setOpenId(null);
              setConfirming(false);
            }}
            aria-label="Back to notes list"
            className="flex items-center gap-1 rounded-full px-2 py-1 font-vt text-[17px] text-[#6B4F8A] transition active:scale-95"
          >
            <ArrowLeft size={17} /> Notes
          </button>
          <button
            type="button"
            onClick={deleteOpen}
            aria-label={confirming ? "Confirm delete note" : "Delete note"}
            className={`flex items-center gap-1 rounded-full px-3 py-1 font-vt text-[16px] transition active:scale-95 ${
              confirming ? "bg-[#B5476B] text-white" : "text-[#B5476B]"
            }`}
          >
            <Trash2 size={15} /> {confirming ? "Tap again to delete" : "Delete"}
          </button>
        </header>
        <div className="flex min-h-0 flex-1 flex-col gap-2 px-5 pb-3">
          <input
            value={open.title}
            onChange={(e) => edit({ title: e.target.value })}
            placeholder="Title"
            aria-label="Note title"
            maxLength={80}
            className="bg-transparent font-vt text-[26px] leading-tight text-[#2A2030] outline-none placeholder:text-[#2A2030]/35"
          />
          <p className="font-vt text-[13px] text-[#8A7B93]">
            Edited {dateLabel(open.updatedAt)} · {wordCount(open.body)} {wordCount(open.body) === 1 ? "word" : "words"}
          </p>
          <textarea
            value={open.body}
            onChange={(e) => edit({ body: e.target.value })}
            placeholder="Write something small for later."
            aria-label="Note text"
            maxLength={8000}
            className="no-scrollbar min-h-0 flex-1 resize-none bg-transparent font-hand text-[21px] leading-snug text-[#2A2030] outline-none placeholder:text-[#2A2030]/35"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#0E0A18] text-white">
      <header className="flex items-center justify-between px-4 pb-2 pt-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Home Screen"
          className="flex items-center gap-1 rounded-full px-2 py-1 font-vt text-[17px] text-[#D3C2EE] transition active:scale-95"
        >
          <ArrowLeft size={17} /> Home
        </button>
        <button
          type="button"
          onClick={newNote}
          aria-label="New note"
          className="grid h-9 w-9 place-items-center rounded-full bg-[#8A64B8] text-white transition active:scale-90"
        >
          <Plus size={18} />
        </button>
      </header>

      <div className="flex items-center gap-3 px-5">
        <PixelNotesIcon size={30} />
        <div>
          <p className="font-pixel text-[9px] tracking-[0.2em] text-[#D3C2EE]/80">NOTES</p>
          <h1 className="mt-1 font-vt text-[26px] leading-none text-[#F6EEDC]">Small things</h1>
        </div>
      </div>

      <label className="mx-4 mt-4 flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2">
        <Search size={15} className="text-[#A992D2]" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search notes"
          aria-label="Search notes"
          className="min-w-0 flex-1 bg-transparent font-vt text-[16px] text-[#F6EEDC] outline-none placeholder:text-[#A992D2]/60"
        />
      </label>

      {visible.length === 0 ? (
        <p className="mx-6 mt-10 text-center font-vt text-[17px] leading-snug text-[#A992D2]">
          {notes.length === 0 ? "No notes yet. Tap + to write one." : "No notes match that search."}
        </p>
      ) : (
        <ul aria-label="Notes" className="no-scrollbar mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto px-4 pb-6">
          {visible.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => {
                  setOpenId(n.id);
                  setConfirming(false);
                  sound.tap();
                }}
                className="w-full rounded-[18px] border border-white/10 bg-white/[0.035] px-4 py-3 text-left transition active:scale-[0.985]"
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-vt text-[18px] leading-tight text-[#F6EEDC]">{n.title || "Untitled"}</span>
                  <span className="shrink-0 font-vt text-[12px] text-[#A992D2]">{dateLabel(n.updatedAt)}</span>
                </span>
                <span className="mt-0.5 line-clamp-2 block font-vt text-[14px] leading-snug text-[#A992D2]">
                  {n.body.trim() || "Nothing written yet"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
