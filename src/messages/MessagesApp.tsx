import { ArrowLeft } from "lucide-react";
import { HOME_GREETING, LOCK_NOTIFICATION } from "../content";
import { sound } from "../sound";
import { PixelMessagesIcon } from "../components/PixelArt";

interface MessagesAppProps {
  onBack: () => void;
  onOpenLetters: () => void;
  /** The lock greeting the owner chose; shown as the first note in the thread. */
  lockGreeting: string;
  letterNoticeCleared: boolean;
}

/**
 * Messages: a read-only thread of the notes this phone already shows. Nothing new is written here,
 * and the secret notes stay where they are found (the star and the tulip on the Home Screen).
 */
export function MessagesApp({ onBack, onOpenLetters, lockGreeting, letterNoticeCleared }: MessagesAppProps) {
  const notes: Array<{ id: string; text: string; action?: "letters" }> = [
    { id: "greeting", text: HOME_GREETING },
    { id: "lock", text: lockGreeting },
    ...(letterNoticeCleared ? [] : [{ id: "letter", text: LOCK_NOTIFICATION, action: "letters" as const }]),
  ];

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#0E0A18] text-white">
      <header className="flex items-center gap-2 px-4 pb-2 pt-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Home Screen"
          className="flex items-center gap-1 rounded-full px-2 py-1 font-vt text-[17px] text-[#D3C2EE] transition active:scale-95"
        >
          <ArrowLeft size={17} /> Home
        </button>
      </header>
      <div className="flex items-center gap-3 px-5">
        <PixelMessagesIcon size={30} />
        <div>
          <p className="font-pixel text-[9px] tracking-[0.2em] text-[#9FD3C7]/90">MESSAGES</p>
          <h1 className="mt-1 font-vt text-[26px] leading-none text-[#F6EEDC]">Pocket Garden</h1>
        </div>
      </div>

      <ol aria-label="Thread" className="no-scrollbar mt-4 min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-6">
        {notes.map((note, i) => (
          <li
            key={note.id}
            className="msg-in flex flex-col items-start"
            style={{ animationDelay: `${120 + i * 160}ms` }}
          >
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
