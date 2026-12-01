import { useEffect, useRef, useState } from "react";
import { ChevronLeft, Lock, Pencil, Check, RotateCcw, Sparkles, Unlock } from "lucide-react";
import { DEFAULT_LETTERS, LetterEntry, LettersState } from "../types";
import { PixelHeart, PixelLettersIcon, PixelStar } from "../components/PixelArt";
import { sound } from "../sound";

interface LettersAppProps {
  onBack: () => void;
  lettersState: LettersState;
  onUpdateLetters: (next: LettersState) => void;
}

type ViewMode =
  | { kind: "inbox" }
  | { kind: "unlocking-ritual" }
  | { kind: "envelope-anim"; id: "main" | "secret" }
  | { kind: "reading"; id: "main" | "secret" }
  | { kind: "editing"; id: "main" | "secret" };

const STAR_NODES = [
  { id: 0, x: 20, y: 26, label: "first star" },
  { id: 1, x: 78, y: 22, label: "second star" },
  { id: 2, x: 24, y: 74, label: "third star" },
  { id: 3, x: 79, y: 76, label: "fourth star" },
];

export function LettersApp({ onBack, lettersState, onUpdateLetters }: LettersAppProps) {
  const [view, setView] = useState<ViewMode>({ kind: "inbox" });
  const [litStars, setLitStars] = useState<number[]>([]);
  const [unlockBurst, setUnlockBurst] = useState(false);

  // Edit draft state
  const [draft, setDraft] = useState<LetterEntry | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPendingTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => () => clearPendingTimer(), []);

  const openLetterAnimated = (id: "main" | "secret") => {
    clearPendingTimer();
    sound.envelopeOpen();
    setView({ kind: "envelope-anim", id });
    timerRef.current = setTimeout(() => {
      setView({ kind: "reading", id });
      timerRef.current = null;
    }, 760);
  };

  const handleOpenSecretCard = () => {
    clearPendingTimer();
    sound.tap();
    if (lettersState.secretUnlocked) {
      openLetterAnimated("secret");
    } else {
      setLitStars([]);
      setUnlockBurst(false);
      setView({ kind: "unlocking-ritual" });
    }
  };

  const handleStarTap = (starId: number) => {
    if (litStars.includes(starId) || unlockBurst) return;
    const next = [...litStars, starId];
    setLitStars(next);
    sound.starChime(next.length - 1);

    if (next.length === STAR_NODES.length) {
      clearPendingTimer();
      setUnlockBurst(true);
      sound.secretUnlock();
      onUpdateLetters({ ...lettersState, secretUnlocked: true });
      timerRef.current = setTimeout(() => {
        openLetterAnimated("secret");
      }, 900);
    }
  };

  const startEditing = (id: "main" | "secret") => {
    sound.tap();
    setDraft({ ...lettersState[id] });
    setView({ kind: "editing", id });
  };

  const saveEdit = () => {
    if (!draft) return;
    sound.unlock();
    onUpdateLetters({
      ...lettersState,
      [draft.id]: {
        ...draft,
        title: draft.title.trim() || DEFAULT_LETTERS[draft.id].title,
        salutation: draft.salutation.trim() || DEFAULT_LETTERS[draft.id].salutation,
        body: draft.body.trim() || DEFAULT_LETTERS[draft.id].body,
        signature: draft.signature.trim() || DEFAULT_LETTERS[draft.id].signature,
      },
    });
    setView({ kind: "reading", id: draft.id });
    setDraft(null);
  };

  const toggleFontStyle = (id: "main" | "secret") => {
    sound.tap();
    const cur = lettersState[id];
    onUpdateLetters({
      ...lettersState,
      [id]: { ...cur, fontStyle: cur.fontStyle === "hand" ? "type" : "hand" },
    });
  };

  const resealSecret = () => {
    sound.lock();
    onUpdateLetters({ ...lettersState, secretUnlocked: false });
    setView({ kind: "inbox" });
  };

  const activeLetter =
    view.kind === "reading" || view.kind === "envelope-anim" ? lettersState[view.id] : null;

  return (
    <div className="anim-app-open relative flex h-full min-h-0 flex-col bg-gradient-to-b from-[#140D25] via-[#201638] to-[#0E0A1B]">
      {/* App Header */}
      <header className="glass-soft flex shrink-0 items-center justify-between border-x-0 border-t-0 px-3 py-2.5">
        <button
          type="button"
          onClick={() => {
            clearPendingTimer();
            sound.tap();
            if (view.kind === "inbox") {
              onBack();
            } else if (view.kind === "editing" && draft) {
              setView({ kind: "reading", id: draft.id });
              setDraft(null);
            } else {
              setView({ kind: "inbox" });
            }
          }}
          aria-label={view.kind === "inbox" ? "Back to Home Screen" : "Back to Letters"}
          className="flex items-center gap-1 rounded-xl px-2 py-1.5 text-[12px] font-medium text-[#D3C2EE] transition hover:bg-white/10 active:scale-95"
        >
          <ChevronLeft size={16} />
          <span>{view.kind === "inbox" ? "Home" : "Letters"}</span>
        </button>

        <div className="text-center">
          <h2 className="font-pixel text-[9px] tracking-wider text-[#FBF7FE]">LETTERS</h2>
          <p className="font-vt text-[14px] leading-none text-[#E8B4CB]">
            {view.kind === "reading"
              ? "unfolded for you"
              : view.kind === "editing"
              ? "editing note"
              : "kept in ink"}
          </p>
        </div>

        <div className="flex min-w-[58px] justify-end">
          {view.kind === "reading" && (
            <button
              type="button"
              onClick={() => startEditing(view.id)}
              aria-label="Edit this letter"
              className="flex items-center gap-1 rounded-xl border border-[#E8B4CB]/35 bg-[#332252] px-2.5 py-1.5 text-[11px] font-semibold text-[#FBF7FE] transition hover:bg-[#432E6B] active:scale-95"
            >
              <Pencil size={12} className="text-[#E8B4CB]" />
              <span>Edit</span>
            </button>
          )}
          {view.kind === "editing" && (
            <button
              type="button"
              onClick={saveEdit}
              aria-label="Save letter changes"
              className="flex items-center gap-1 rounded-xl bg-gradient-to-r from-[#6D4EA1] to-[#B07CB5] px-2.5 py-1.5 text-[11px] font-semibold text-white"
            >
              <Check size={13} />
              <span>Save</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
        {view.kind === "inbox" && (
          <div className="space-y-4">
            <div className="px-1">
              <p className="font-hand text-[24px] leading-snug text-[#FBF7FE]">
                Words I wanted you to keep forever
              </p>
              <p className="mt-0.5 text-[12px] text-[#C6B3D8]/85">
                Tap an envelope to unfold it. Everything you edit stays saved on this phone.
              </p>
            </div>

            {/* Letter 1: Main Romantic Letter */}
            <button
              type="button"
              onClick={() => openLetterAnimated("main")}
              aria-label={`Open letter: ${lettersState.main.title}`}
              className="glass-panel group relative w-full overflow-hidden rounded-3xl p-4 text-left transition hover:border-[#E8B4CB]/45 active:scale-[0.98]"
            >
              <div className="flex items-start gap-3.5">
                <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-[#E8B4CB]/30 bg-[#2C1E4B]">
                  <PixelLettersIcon size={36} />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="inline-block rounded-full bg-[#E8B4CB]/20 px-2 py-0.5 font-pixel text-[6.5px] tracking-wider text-[#F2C6DC]">
                    LETTER 01
                  </span>
                  <h3 className="font-hand mt-1 text-[23px] leading-tight text-[#FBF7FE]">
                    {lettersState.main.title}
                  </h3>
                  <p className="mt-0.5 text-[11.5px] text-[#C6B3D8]/85">
                    {lettersState.main.subtitle}
                  </p>
                </div>
              </div>

              <div className="mt-3.5 flex items-center justify-between border-t border-white/10 pt-2.5 text-[11px] text-[#D3C2EE]">
                <span className="font-vt text-[15px] text-[#E8B4CB]">tap to break the seal ♡</span>
                <span className="text-[#A992D2]">{lettersState.main.dateLabel}</span>
              </div>
            </button>

            {/* Letter 2: Hidden Letter (Locked until interaction!) */}
            <button
              type="button"
              onClick={handleOpenSecretCard}
              aria-label={
                lettersState.secretUnlocked
                  ? `Open unlocked secret letter: ${lettersState.secret.title}`
                  : "Unlock hidden secret letter"
              }
              className={`group relative w-full overflow-hidden rounded-3xl p-4 text-left transition active:scale-[0.98] ${
                lettersState.secretUnlocked
                  ? "glass-panel border-[#E8B4CB]/40 anim-secret-glow"
                  : "glass-soft border-dashed border-[#A992D2]/40 hover:border-[#E8B4CB]/55"
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div className="relative grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-[#A992D2]/30 bg-[#1B1230]">
                  {lettersState.secretUnlocked ? (
                    <Unlock size={22} className="text-[#E8B4CB]" />
                  ) : (
                    <Lock size={22} className="text-[#A992D2]" />
                  )}
                  <span className="absolute -right-1 -top-1">
                    <PixelStar size={12} color="#F3E6C8" className="anim-twinkle" />
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#6E85B7]/25 px-2 py-0.5 font-pixel text-[6.5px] tracking-wider text-[#C8D8FA]">
                    {lettersState.secretUnlocked ? "SECRET UNLOCKED" : "HIDDEN LETTER"}
                  </span>
                  <h3 className="font-hand mt-1 text-[23px] leading-tight text-[#FBF7FE]">
                    {lettersState.secret.title}
                  </h3>
                  <p className="mt-0.5 text-[11.5px] text-[#C6B3D8]/85">
                    {lettersState.secretUnlocked
                      ? "you lit the stars — tap to read again"
                      : "sealed by four quiet stars · tap to unlock"}
                  </p>
                </div>
              </div>

              <div className="mt-3.5 flex items-center justify-between border-t border-white/10 pt-2.5">
                <span className="font-vt text-[15px] text-[#C8D8FA]">
                  {lettersState.secretUnlocked ? "✦ unlocked for you" : "✦ touch the stars to open"}
                </span>
                <Sparkles size={13} className="text-[#E8B4CB]" />
              </div>
            </button>
          </div>
        )}

        {/* Interactive Hidden Letter Unlock Ritual */}
        {view.kind === "unlocking-ritual" && (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="glass-panel relative w-full rounded-3xl p-5">
              <span className="font-pixel text-[7.5px] tracking-widest text-[#E8B4CB]">
                SEALED UNDER STARLIGHT
              </span>
              <h3 className="font-hand mt-2 text-[26px] leading-tight text-[#FBF7FE]">
                Tap all four glowing stars to break the wax seal
              </h3>
              <p className="mt-1 text-[11.5px] text-[#C6B3D8]/85">
                {litStars.length} of {STAR_NODES.length} stars awake
              </p>

              {/* Interactive Star Constellation Envelope Box */}
              <div className="relative mx-auto mt-5 h-52 w-full max-w-[260px] rounded-2xl border border-[#D3C2EE]/20 bg-[#100A1F]/80">
                {/* Connecting constellation lines */}
                <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                  {litStars.map((nodeId, idx) => {
                    if (idx === 0) return null;
                    const prev = STAR_NODES[litStars[idx - 1]];
                    const curr = STAR_NODES[nodeId];
                    return (
                      <line
                        key={`${prev.id}-${curr.id}`}
                        x1={prev.x}
                        y1={prev.y}
                        x2={curr.x}
                        y2={curr.y}
                        stroke="#E8B4CB"
                        strokeWidth="1.2"
                        strokeDasharray="2 2"
                        opacity="0.85"
                      />
                    );
                  })}
                </svg>

                {/* Center Wax Heart Seal */}
                <div
                  className={`absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 transition-all duration-500 ${
                    unlockBurst
                      ? "scale-125 border-[#F3E6C8] bg-[#E8B4CB] shadow-[0_0_38px_rgba(232,180,203,0.9)]"
                      : "border-[#E8B4CB]/50 bg-[#3B2358]/90 shadow-[0_0_20px_rgba(169,146,210,0.4)]"
                  }`}
                >
                  <PixelHeart size={22} color={unlockBurst ? "#26143A" : "#E8B4CB"} />
                </div>

                {/* 4 Clickable Pixel Stars */}
                {STAR_NODES.map((node) => {
                  const isLit = litStars.includes(node.id);
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => handleStarTap(node.id)}
                      aria-label={`Light ${node.label}`}
                      style={{ left: `${node.x}%`, top: `${node.y}%` }}
                      className={`absolute grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full transition duration-300 active:scale-90 ${
                        isLit
                          ? "scale-110 bg-[#E8B4CB]/25 shadow-[0_0_20px_rgba(243,230,200,0.75)]"
                          : "bg-[#2C1F4A]/70 ring-1 ring-[#D3C2EE]/35 hover:scale-110 hover:ring-[#E8B4CB]"
                      }`}
                    >
                      <PixelStar
                        size={isLit ? 22 : 16}
                        color={isLit ? "#FFF3CE" : "#B8A5DF"}
                        className={isLit ? "" : "anim-twinkle"}
                      />
                    </button>
                  );
                })}
              </div>

              <p className="font-vt mt-4 text-[16px] text-[#E8B4CB]">
                {unlockBurst ? "✦ the seal is opening…" : "each star holds a tiny note"}
              </p>
            </div>
          </div>
        )}

        {/* Envelope-Opening Flap Animation */}
        {view.kind === "envelope-anim" && (
          <div className="flex h-full flex-col items-center justify-center">
            <div className="relative h-40 w-64" style={{ perspective: "750px" }}>
              {/* Envelope Body */}
              <div className="absolute inset-0 overflow-hidden rounded-2xl border-2 border-[#D3C2EE]/45 bg-gradient-to-br from-[#2F204D] to-[#1D1333] shadow-[0_18px_40px_rgba(0,0,0,0.55)]">
                <div
                  className="absolute inset-x-0 bottom-0 h-24 bg-[#261A40]"
                  style={{ clipPath: "polygon(0 100%, 50% 28%, 100% 100%)" }}
                />
              </div>
              {/* Animated Rising Letter Slip */}
              <div className="anim-letter-rise absolute inset-x-4 top-3 bottom-6 rounded-xl bg-[#F8F2F9] shadow-md" />
              {/* Animated Top Flap */}
              <div
                className="anim-flap absolute inset-x-0 top-0 h-20 origin-top rounded-t-2xl bg-[#3F2B66]"
                style={{ clipPath: "polygon(0 0, 100% 0, 50% 100%)" }}
              />
              {/* Heart Seal */}
              <div className="absolute left-1/2 top-[44%] grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#E8B4CB] shadow">
                <PixelHeart size={13} color="#24153B" />
              </div>
            </div>
            <p className="font-hand mt-5 text-[22px] text-[#E8B4CB]">unfolding your letter…</p>
          </div>
        )}

        {/* Reading Letter View */}
        {view.kind === "reading" && activeLetter && (
          <div className="anim-letter-rise space-y-3 pb-4">
            {/* Font style switcher & optional re-seal */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => toggleFontStyle(activeLetter.id)}
                className="glass-soft rounded-full px-3 py-1 text-[11px] text-[#D3C2EE] transition hover:border-[#E8B4CB]/45"
              >
                Style: <strong className="text-[#FBF7FE]">{activeLetter.fontStyle === "hand" ? "Handwritten" : "Typewriter"}</strong>
              </button>

              {activeLetter.id === "secret" && (
                <button
                  type="button"
                  onClick={resealSecret}
                  className="flex items-center gap-1 rounded-full bg-white/8 px-2.5 py-1 text-[10.5px] text-[#C6B3D8] transition hover:bg-white/15"
                  title="Re-lock this secret letter before gifting"
                >
                  <RotateCcw size={11} />
                  <span>Re-seal</span>
                </button>
              )}
            </div>

            {/* Warm Unfolded Stationery Card */}
            <article className="paper-stationery relative overflow-hidden rounded-3xl border border-[#D3C2EE]/55 p-5 text-[#251A38] shadow-[0_14px_38px_rgba(8,4,18,0.55)]">
              <div className="mb-3 flex items-center justify-between border-b border-[#A992D2]/30 pb-2.5">
                <span className="font-pixel text-[7px] uppercase tracking-widest text-[#6D4EA1]">
                  {activeLetter.dateLabel}
                </span>
                <PixelHeart size={13} color="#C9749D" />
              </div>

              <h3 className="font-hand text-[26px] leading-tight text-[#342152]">
                {activeLetter.title}
              </h3>

              <div
                className={
                  activeLetter.fontStyle === "hand"
                    ? "font-hand mt-4 space-y-3 text-[22px] leading-[1.35] text-[#2B1F3F]"
                    : "font-type mt-4 space-y-3 text-[13.5px] leading-[1.78] text-[#2B1F3F]"
                }
              >
                <p className="font-semibold text-[#4B3173]">{activeLetter.salutation}</p>
                <p className="whitespace-pre-line">{activeLetter.body}</p>
                <p className="pt-3 text-right font-semibold text-[#5C3A85]">
                  {activeLetter.signature}
                </p>
              </div>
            </article>
          </div>
        )}

        {/* Editing Letter View */}
        {view.kind === "editing" && draft && (
          <div className="space-y-3 pb-4">
            <div className="glass-panel space-y-3 rounded-3xl p-4">
              <div>
                <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#C6B3D8]">
                  Letter Title
                </label>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-[#120C21]/90 px-3 py-2 text-[13px] text-white outline-none focus:border-[#E8B4CB]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#C6B3D8]">
                  Opening Greeting
                </label>
                <input
                  type="text"
                  value={draft.salutation}
                  onChange={(e) => setDraft({ ...draft, salutation: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-[#120C21]/90 px-3 py-2 text-[13px] text-white outline-none focus:border-[#E8B4CB]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#C6B3D8]">
                  Your Message
                </label>
                <textarea
                  rows={9}
                  value={draft.body}
                  onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                  className="w-full resize-none rounded-xl border border-white/15 bg-[#120C21]/90 px-3 py-2.5 text-[13px] leading-relaxed text-white outline-none focus:border-[#E8B4CB]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#C6B3D8]">
                  Closing Signature
                </label>
                <input
                  type="text"
                  value={draft.signature}
                  onChange={(e) => setDraft({ ...draft, signature: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-[#120C21]/90 px-3 py-2 text-[13px] text-white outline-none focus:border-[#E8B4CB]"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDraft({ ...DEFAULT_LETTERS[draft.id] })}
                  className="rounded-xl border border-white/15 px-3 py-2 text-[11.5px] text-[#C6B3D8] hover:bg-white/10"
                >
                  Reset Default
                </button>
                <button
                  type="button"
                  onClick={saveEdit}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#6B4B9E] to-[#B07CB5] py-2 text-[12px] font-semibold text-white"
                >
                  <Check size={14} />
                  <span>Save Letter Locally</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
