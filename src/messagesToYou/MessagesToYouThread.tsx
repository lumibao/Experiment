import { useEffect, useRef, useState } from "react";
import { ArrowLeft, FileText, RotateCcw, Send } from "lucide-react";
import { CONVERSATION_TITLES, SCRIPT, SECRET_DOCUMENT, SENDER } from "./script";
import { isFinished, openReplyConversation, suggestedFor, type Delivered, type MtuState } from "./store";
import { sound } from "../sound";

interface ThreadProps {
  state: MtuState;
  onBack: () => void;
  onReply: (text: string, conv: number | null, suggested: boolean) => void;
  onOpenSecret: () => void;
  onReplay: () => void;
  onComposing: (composing: boolean) => void;
}

const conversationLabel = (conv: number) => (conv < CONVERSATION_TITLES.length ? CONVERSATION_TITLES[conv] : "The letter");

/** One conversation thread with Hatsuki: bubbles, typing, suggested replies, a free reply box, and the link. */
export function MessagesToYouThread({ state, onBack, onReply, onOpenSecret, onReplay, onComposing }: ThreadProps) {
  const [now, setNow] = useState(() => Date.now());
  const [draft, setDraft] = useState("");
  const [confirmReplay, setConfirmReplay] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [state.delivered.length]);

  const started = state.startedAt !== null;
  const typing = started && state.cursor < SCRIPT.length && state.dueAt !== null && state.dueAt - now < 2000 && state.dueAt - now > -500;
  const replyConv = openReplyConversation(state);
  const chips = suggestedFor(replyConv);
  const finished = isFinished(state);

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onReply(draft, replyConv, false);
    setDraft("");
  };

  let lastConv = -1;
  const rows: React.ReactNode[] = [];
  state.delivered.forEach((d: Delivered, i) => {
    if (d.conv !== lastConv && d.kind !== "reply" && d.kind !== "response") {
      lastConv = d.conv;
      rows.push(
        <li key={`div-${d.conv}-${i}`} className="my-2 text-center font-vt text-[13px] tracking-wide text-[#A992D2]">
          — {conversationLabel(d.conv)} —
        </li>
      );
    }
    const mine = d.from === "her";
    if (d.kind === "link" && !d.text) {
      // The link card stands on its own; the script gives no words before it.
      rows.push(
        <li key={d.id} className="msg-in flex flex-col items-start gap-2">
          <div className="w-[86%] rounded-[14px] border border-[#E8D8CC]/60 bg-[#FFFCF7] p-3 text-[#3A2A2E]">
            <div className="flex items-start gap-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[8px] bg-[#F4D9E1] text-[#A8415F]"><FileText size={17} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold leading-snug">{SECRET_DOCUMENT.title}</span>
                <span className="block text-[11px] leading-snug text-[#7A6A66]">{SECRET_DOCUMENT.subtitle}</span>
                <span className="mt-1 block truncate font-pixel text-[7px] text-[#8C64AE]">{SECRET_DOCUMENT.url}</span>
              </span>
            </div>
            <button type="button" onClick={() => { sound.tap(); onOpenSecret(); }} className="mt-2.5 w-full rounded-[8px] bg-[#A8415F] py-2 font-vt text-[17px] text-white transition active:scale-[0.98]">
              {SECRET_DOCUMENT.linkLabel}
            </button>
          </div>
        </li>
      );
      return;
    }
    if (d.kind === "link") {
      rows.push(
        <li key={d.id} className="msg-in flex flex-col items-start gap-2">
          <p className="max-w-[86%] rounded-[18px] rounded-bl-[6px] bg-[#2A2140] px-4 py-2.5 font-hand text-[19px] leading-snug text-[#FFF8EC]">{d.text}</p>
          <div className="w-[86%] rounded-[14px] border border-[#E8D8CC]/60 bg-[#FFFCF7] p-3 text-[#3A2A2E]">
            <div className="flex items-start gap-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[8px] bg-[#F4D9E1] text-[#A8415F]"><FileText size={17} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold leading-snug">{SECRET_DOCUMENT.title}</span>
                <span className="block text-[11px] leading-snug text-[#7A6A66]">{SECRET_DOCUMENT.subtitle}</span>
                <span className="mt-1 block truncate font-pixel text-[7px] text-[#8C64AE]">{SECRET_DOCUMENT.url}</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                sound.tap();
                onOpenSecret();
              }}
              className="mt-2.5 w-full rounded-[8px] bg-[#A8415F] py-2 font-vt text-[17px] text-white transition active:scale-[0.98]"
            >
              {SECRET_DOCUMENT.linkLabel}
            </button>
          </div>
        </li>
      );
      return;
    }
    rows.push(
      <li key={d.id} className={`msg-in flex flex-col ${mine ? "items-end" : "items-start"}`}>
        <p
          className={`max-w-[82%] px-4 py-2.5 text-[15px] leading-snug shadow-[0_6px_16px_rgba(0,0,0,0.3)] ${
            mine ? "rounded-[18px] rounded-br-[6px] bg-[#8A64B8] text-white" : "rounded-[18px] rounded-bl-[6px] bg-[#2A2140] text-[#FFF8EC]"
          } ${d.kind === "sign" ? "font-hand text-[21px]" : "font-hand text-[19px]"}`}
        >
          {d.text}
        </p>
        {mine && <span className="mt-0.5 text-[10px] text-[#A992D2]">Sent</span>}
      </li>
    );
  });

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#0E0A18] text-white">
      <header className="flex items-center justify-between px-3 pb-2 pt-3">
        <button type="button" onClick={onBack} aria-label="Back to conversations" className="flex items-center gap-1 rounded-full px-2 py-1 font-vt text-[17px] text-[#D3C2EE] transition active:scale-95">
          <ArrowLeft size={17} /> Messages
        </button>
        <button
          type="button"
          onClick={() => {
            if (!confirmReplay) {
              setConfirmReplay(true);
              return;
            }
            setConfirmReplay(false);
            onReplay();
          }}
          aria-label={confirmReplay ? "Confirm replay" : "Replay the messages"}
          className={`flex items-center gap-1 rounded-full px-3 py-1 font-vt text-[15px] transition active:scale-95 ${confirmReplay ? "bg-[#8A64B8] text-white" : "text-[#D3C2EE]"}`}
        >
          <RotateCcw size={14} /> {confirmReplay ? "Tap again" : "Replay"}
        </button>
      </header>

      <div className="flex items-center gap-3 px-4 pb-2">
        <span aria-hidden="true" className="grid h-10 w-10 place-items-center bg-[#8A64B8] font-pixel text-[14px] text-white">H</span>
        <div>
          <h1 className="font-vt text-[24px] leading-none text-[#F6EEDC]">{SENDER.name}</h1>
          <p className="font-vt text-[13px] text-[#9FD3C7]">{typing ? "typing…" : finished ? "a little something for you" : "active now"}</p>
        </div>
      </div>

      <ol aria-label="Conversation" className="no-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-3">
        {rows}
        {typing && (
          <li className="flex items-start" aria-label="Hatsuki is typing">
            <span className="flex gap-1 rounded-[16px] bg-[#2A2140] px-3 py-2.5">
              {[0, 1, 2].map((i) => (
                <span key={i} className="h-1.5 w-1.5 rounded-full bg-[#D3C2EE]" style={{ animation: `typingDot 1.1s ${i * 0.15}s infinite ease-in-out` }} />
              ))}
            </span>
          </li>
        )}
        {!started && <li className="py-6 text-center font-vt text-[15px] text-[#A992D2]">Nothing here yet. Messages will start arriving.</li>}
        <div ref={endRef} />
      </ol>

      {chips.length > 0 && (
        <div className="flex flex-wrap gap-2 px-4 pb-2" role="group" aria-label="Suggested replies">
          {chips.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onReply(c, replyConv, true)}
              className="rounded-full border border-[#E8B4CB]/50 bg-[#2A2140] px-3 py-1.5 font-hand text-[17px] text-[#FFF8EC] transition active:scale-95"
            >
              {c}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={send} className="flex items-center gap-2 px-3 pb-4">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={() => onComposing(true)}
          onBlur={() => onComposing(false)}
          maxLength={240}
          placeholder="Reply…"
          aria-label="Type a reply"
          className="min-w-0 flex-1 rounded-full border border-white/10 bg-[#1B1231] px-4 py-2 font-hand text-[18px] text-white outline-none placeholder:text-[#A992D2]/60 focus:border-[#E8B4CB]/60"
        />
        <button type="submit" aria-label="Send reply" disabled={!draft.trim()} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#8A64B8] text-white transition active:scale-90 disabled:opacity-40">
          <Send size={16} />
        </button>
      </form>
    </div>
  );
}
