import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { HOME_GREETING, LOCK_NOTIFICATION } from "../content";
import { sound } from "../sound";
import { PixelMessagesIcon } from "../components/PixelArt";
import { MessagesToYouThread } from "../messagesToYou/MessagesToYouThread";
import { SCRIPT, SENDER } from "../messagesToYou/script";
import type { MtuState } from "../messagesToYou/store";

interface MessagesAppProps {
  onBack: () => void;
  onOpenLetters: () => void;
  /** The lock greeting the owner chose; shown as the first note in the Pocket Garden thread. */
  lockGreeting: string;
  letterNoticeCleared: boolean;
  mtu: MtuState;
  onReply: (text: string, conv: number | null, suggested: boolean) => void;
  onReplay: () => void;
  onOpenSecret: () => void;
  onComposing: (composing: boolean) => void;
  /** True while the Hatsuki thread is on screen. New messages then stay in the thread, not as banners. */
  onThreadOpen: (open: boolean) => void;
}

type View = "list" | "hatsuki" | "garden";

/**
 * Messages: two conversations. "Hatsuki" holds the messages that lead to the letter. "Pocket Garden"
 * keeps the notes this phone already shows, unchanged.
 */
export function MessagesApp({ onBack, onOpenLetters, lockGreeting, letterNoticeCleared, mtu, onReply, onReplay, onOpenSecret, onComposing, onThreadOpen }: MessagesAppProps) {
  const [view, setView] = useState<View>("list");
  useEffect(() => {
    onThreadOpen(view === "hatsuki");
    return () => onThreadOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  if (view === "hatsuki") {
    return (
      <MessagesToYouThread
        state={mtu}
        onBack={() => {
          onComposing(false);
          setView("list");
        }}
        onReply={onReply}
        onReplay={onReplay}
        onOpenSecret={onOpenSecret}
        onComposing={onComposing}
      />
    );
  }

  if (view === "garden") {
    const notes: Array<{ id: string; text: string; action?: "letters" }> = [
      { id: "greeting", text: HOME_GREETING },
      { id: "lock", text: lockGreeting },
      ...(letterNoticeCleared ? [] : [{ id: "letter", text: LOCK_NOTIFICATION, action: "letters" as const }]),
    ];
    return (
      <div className="flex h-full min-h-0 flex-col bg-[#0E0A18] text-white">
        <header className="flex items-center gap-2 px-4 pb-2 pt-3">
          <button type="button" onClick={() => setView("list")} aria-label="Back to conversations" className="flex items-center gap-1 rounded-full px-2 py-1 font-vt text-[17px] text-[#D3C2EE] transition active:scale-95">
            <ArrowLeft size={17} /> Messages
          </button>
        </header>
        <h1 className="px-5 font-vt text-[26px] leading-none text-[#F6EEDC]">Pocket Garden</h1>
        <ol aria-label="Thread" className="no-scrollbar mt-4 min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-6">
          {notes.map((note, i) => (
            <li key={note.id} className="msg-in flex flex-col items-start" style={{ animationDelay: `${120 + i * 160}ms` }}>
              <div className="max-w-[82%] rounded-[20px] rounded-bl-[6px] bg-[#2A2140] px-4 py-2.5 shadow-[0_6px_16px_rgba(0,0,0,0.3)]">
                <p className="font-hand text-[19px] leading-snug text-[#FFF8EC]">{note.text}</p>
              </div>
              {note.action === "letters" && (
                <button
                  type="button"
                  onClick={() => {
                    sound.tap();
                    onOpenLetters();
                  }}
                  className="ml-2 mt-1.5 rounded-full bg-[#9FD3C7]/15 px-3 py-1 font-vt text-[15px] text-[#CFEDE6] transition active:scale-95"
                >
                  Open Letters
                </button>
              )}
            </li>
          ))}
        </ol>
      </div>
    );
  }

  const last = mtu.delivered.filter((d) => d.from === "hatsuki").slice(-1)[0];
  const scriptTotal = SCRIPT.length;
  return (
    <div className="flex h-full min-h-0 flex-col bg-[#0E0A18] text-white">
      <header className="flex items-center gap-2 px-4 pb-2 pt-3">
        <button type="button" onClick={onBack} aria-label="Back to Home Screen" className="flex items-center gap-1 rounded-full px-2 py-1 font-vt text-[17px] text-[#D3C2EE] transition active:scale-95">
          <ArrowLeft size={17} /> Home
        </button>
      </header>
      <div className="flex items-center gap-3 px-5">
        <PixelMessagesIcon size={30} />
        <div>
          <p className="font-pixel text-[9px] tracking-[0.2em] text-[#9FD3C7]/90">MESSAGES</p>
          <h1 className="mt-1 font-vt text-[26px] leading-none text-[#F6EEDC]">Conversations</h1>
        </div>
      </div>
      <ul aria-label="Conversations" className="mt-4 min-h-0 flex-1 space-y-2 overflow-y-auto px-4 pb-6">
        <li>
          <button type="button" onClick={() => setView("hatsuki")} className="flex w-full items-center gap-3 rounded-[16px] border border-white/10 bg-white/[0.035] px-3 py-3 text-left transition active:scale-[0.985]">
            <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center bg-[#8A64B8] font-pixel text-[14px] text-white">H</span>
            <span className="min-w-0 flex-1">
              <span className="block font-vt text-[18px] leading-tight text-[#F6EEDC]">{SENDER.name}</span>
              <span className="block truncate font-hand text-[16px] text-[#A992D2]">
                {last ? last.text : "Nothing yet"}
              </span>
            </span>
            <span className="shrink-0 font-vt text-[12px] text-[#A992D2]">
              {mtu.delivered.filter((d) => d.from === "hatsuki").length}/{scriptTotal}
            </span>
          </button>
        </li>
        <li>
          <button type="button" onClick={() => setView("garden")} className="flex w-full items-center gap-3 rounded-[16px] border border-white/10 bg-white/[0.035] px-3 py-3 text-left transition active:scale-[0.985]">
            <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#9FD3C7]/20"><PixelMessagesIcon size={22} /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-vt text-[18px] leading-tight text-[#F6EEDC]">Pocket Garden</span>
              <span className="block truncate font-hand text-[16px] text-[#A992D2]">{HOME_GREETING}</span>
            </span>
          </button>
        </li>
      </ul>
    </div>
  );
}
