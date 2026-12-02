import { useEffect, useRef, useState } from "react";
import { ChevronLeft, Send } from "lucide-react";
import { PixelSprite } from "../components/PixelArt";
import { sound } from "../sound";
import {
  OFFLINE_MESSAGE,
  QUICK_REPLIES,
  SESSION_ACTIVE_MS,
  SIMULATION_LABEL,
  greetingReply,
  replyTo,
} from "./dialogue";

interface MessengerAppProps {
  onBack: () => void;
}

type Sender = "me" | "hatsuki" | "divider";
interface Msg {
  id: number;
  from: Sender;
  text: string;
  at: number;
}
interface MessengerState {
  introSeen: boolean;
  messages: Msg[];
  /** Active chat time in ms. Only grows while the chat is open and visible. */
  activeMs: number;
  offline: boolean;
  nextId: number;
}

const STORAGE_KEY = "pg:messenger:v1";

const EMPTY: MessengerState = { introSeen: false, messages: [], activeMs: 0, offline: false, nextId: 1 };

function load(): MessengerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<MessengerState>;
    return {
      introSeen: !!parsed.introSeen,
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      activeMs: typeof parsed.activeMs === "number" ? parsed.activeMs : 0,
      offline: !!parsed.offline,
      nextId: typeof parsed.nextId === "number" ? parsed.nextId : 1,
    };
  } catch {
    return EMPTY;
  }
}

function save(state: MessengerState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: the chat still works for this visit.
  }
}

/** Pixel profile picture for the simulated Hatsuki. */
const AVATAR_ROWS = [
  "..HHHHHH..",
  ".HHHHHHHH.",
  ".HHHHHHHH.",
  ".HSSSSSSH.",
  ".SKSSSSKS.",
  ".SSSSSSSS.",
  ".SSSRRSSS.",
  "..SSSSSS..",
  "..AAAAAA..",
  ".AAAAAAAA.",
];
const AVATAR_PALETTE = { H: "#2A1D45", S: "#F3D5C4", K: "#24153B", R: "#E8B4CB", A: "#6E55A0" };

function timeLabel(at: number) {
  return new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: true });
}

export function MessengerApp({ onBack }: MessengerAppProps) {
  const [state, setState] = useState<MessengerState>(load);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const [visible, setVisible] = useState(() => document.visibilityState === "visible");
  const listRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const greetedRef = useRef(false);

  const update = (fn: (s: MessengerState) => MessengerState) => setState((s) => fn(s));

  // Persist every change.
  useEffect(() => {
    save(state);
  }, [state]);

  // Clear pending reply timers on leave.
  useEffect(() => {
    return () => timers.current.forEach((id) => window.clearTimeout(id));
  }, []);

  // Pause the active-time counter when the app is hidden.
  useEffect(() => {
    const onVis = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // First visit: greet once.
  useEffect(() => {
    if (greetedRef.current) return;
    greetedRef.current = true;
    if (state.messages.length === 0) {
      const id = state.nextId;
      update((s) => ({
        ...s,
        nextId: id + 1,
        messages: [{ id, from: "hatsuki", text: greetingReply(), at: Date.now() }],
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Session timer: counts only while the chat is online, open, and visible.
  useEffect(() => {
    if (state.offline || !visible) return;
    const id = window.setInterval(() => {
      update((s) => (s.offline ? s : { ...s, activeMs: s.activeMs + 1000 }));
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.offline, visible]);

  // When the session time is used up, Hatsuki says he's stepping away (inside the fiction).
  useEffect(() => {
    if (state.offline || state.activeMs < SESSION_ACTIVE_MS) return;
    setTyping(true);
    const t = window.setTimeout(() => {
      setTyping(false);
      update((s) => {
        if (s.offline) return s;
        const id = s.nextId;
        return {
          ...s,
          offline: true,
          nextId: id + 1,
          messages: [...s.messages, { id, from: "hatsuki", text: OFFLINE_MESSAGE, at: Date.now() }],
        };
      });
    }, 1400);
    timers.current.push(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.activeMs, state.offline]);

  // Keep the newest message in view.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [state.messages.length, typing]);

  const send = (raw: string) => {
    const text = raw.trim();
    if (!text || state.offline || typing) return;
    sound.tap();
    const myId = state.nextId;
    update((s) => ({
      ...s,
      nextId: myId + 1,
      messages: [...s.messages, { id: myId, from: "me", text, at: Date.now() }],
    }));
    setDraft("");
    setTyping(true);

    // Read the chat so far (plus this message) so the reply can follow the conversation.
    const history = state.messages
      .filter((m) => m.from !== "divider")
      .slice(-12)
      .map((m) => ({ from: m.from as "me" | "hatsuki", text: m.text }));
    const bubbles = replyTo(history, text);

    // Each bubble appears after a short "typing" beat, like a person texting.
    let at = 900 + Math.random() * 700;
    bubbles.forEach((bubble, i) => {
      const last = i === bubbles.length - 1;
      const t = window.setTimeout(() => {
        update((s) => {
          const id = s.nextId;
          return { ...s, nextId: id + 1, messages: [...s.messages, { id, from: "hatsuki", text: bubble, at: Date.now() }] };
        });
        setTyping(!last);
      }, at);
      timers.current.push(t);
      at += 800 + Math.random() * 600;
    });
  };

  const startNewConversation = () => {
    sound.tap();
    update((s) => {
      const dividerId = s.nextId;
      const greetId = s.nextId + 1;
      return {
        ...s,
        offline: false,
        activeMs: 0,
        nextId: s.nextId + 2,
        messages: [
          ...s.messages,
          { id: dividerId, from: "divider", text: "New conversation", at: Date.now() },
          { id: greetId, from: "hatsuki", text: greetingReply(), at: Date.now() },
        ],
      };
    });
  };

  const dismissIntro = () => {
    sound.tap();
    update((s) => ({ ...s, introSeen: true }));
  };

  const online = !state.offline;

  return (
    <div className="anim-app-open relative flex h-full min-h-0 flex-col overflow-hidden bg-gradient-to-b from-[#150E26] via-[#1A1232] to-[#0B0814]">
      {/* Header */}
      <header className="glass-soft flex shrink-0 items-center gap-2 border-x-0 border-t-0 px-2.5 py-2">
        <button
          type="button"
          onClick={() => {
            sound.tap();
            onBack();
          }}
          aria-label="Back to Home Screen"
          className="grid h-9 w-8 place-items-center rounded-xl text-[#D3C2EE] transition hover:bg-white/10 active:scale-95"
        >
          <ChevronLeft size={18} />
        </button>
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#E8B4CB]/40 bg-[#24183C]">
          <PixelSprite rows={AVATAR_ROWS} palette={AVATAR_PALETTE} size={30} label="Hatsuki profile picture" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-hand text-[21px] leading-none text-[#FFF8FD]">Hatsuki</h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-[#C6B3D8]">
            <span
              aria-hidden="true"
              className={`inline-block h-2 w-2 rounded-full ${online ? "bg-[#9FE0A8] shadow-[0_0_6px_#9FE0A8]" : "bg-[#7C7390]"}`}
            />
            <span role="status" aria-live="polite">
              {online ? "Online" : "Offline"}
            </span>
          </p>
        </div>
        <span
          className="shrink-0 rounded-full border border-[#F3E6C8]/30 bg-[#F3E6C8]/10 px-2 py-0.5 font-vt text-[13px] leading-none text-[#F3E6C8]"
          title="This chat is a fictional simulation, not Hatsuki's real account."
        >
          AI simulation
        </span>
      </header>

      {/* First-time explanation */}
      {!state.introSeen && (
        <div role="dialog" aria-modal="true" aria-label="About this chat" className="anim-fade-soft absolute inset-0 z-30 flex items-center justify-center bg-[#05030A]/75 p-5 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-[330px] rounded-3xl p-5">
            <p className="font-pixel text-[7px] tracking-widest text-[#F3E6C8]">{SIMULATION_LABEL.toUpperCase()}</p>
            <p className="mt-3 font-hand text-[22px] leading-tight text-[#FFF8FD]">This is a fictional chat.</p>
            <p className="mt-2 text-[12.5px] leading-relaxed text-[#E7DCEC]">
              These replies are an AI-style simulation written for Pocket Garden. They are not live messages from the real Hatsuki, and this is not connected to his Messenger account. Everything stays on this phone.
            </p>
            <p className="mt-2 text-[12.5px] leading-relaxed text-[#E7DCEC]">
              After a while in the chat, the simulated Hatsuki will say he's stepping away, and you can start a new conversation later.
            </p>
            <button
              type="button"
              onClick={dismissIntro}
              className="mt-4 w-full rounded-2xl bg-gradient-to-r from-[#6E55A0] to-[#5D418A] py-2.5 text-[13px] font-semibold text-white transition active:scale-95"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Conversation */}
      <div ref={listRef} className="no-scrollbar min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-3 py-3">
        {state.messages.map((m) => {
          if (m.from === "divider") {
            return (
              <p key={m.id} className="py-1 text-center font-vt text-[15px] text-[#C6B3D8]">
                — {m.text} —
              </p>
            );
          }
          const mine = m.from === "me";
          return (
            <div key={m.id} className={`anim-fade-soft flex ${mine ? "justify-end" : "justify-start"} gap-2`}>
              {!mine && (
                <div className="mt-auto grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#24183C]">
                  <PixelSprite rows={AVATAR_ROWS} palette={AVATAR_PALETTE} size={20} />
                </div>
              )}
              <div className="max-w-[78%]">
                <div
                  className={`rounded-2xl px-3.5 py-2 text-[14px] leading-snug shadow-[0_6px_16px_rgba(4,2,12,0.35)] ${
                    mine
                      ? "rounded-br-md bg-gradient-to-br from-[#7A5DB8] to-[#5D418A] text-white"
                      : "rounded-bl-md border border-white/10 bg-[#211838]/90 text-[#F7F1FA]"
                  }`}
                >
                  {m.text}
                </div>
                <p className={`mt-0.5 px-1 text-[10px] text-[#8E80A8] ${mine ? "text-right" : ""}`}>{timeLabel(m.at)}</p>
              </div>
            </div>
          );
        })}

        {typing && (
          <div className="flex items-center gap-2" aria-label="Hatsuki is typing">
            <div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#24183C]">
              <PixelSprite rows={AVATAR_ROWS} palette={AVATAR_PALETTE} size={20} />
            </div>
            <div className="flex gap-1 rounded-2xl rounded-bl-md border border-white/10 bg-[#211838]/90 px-3.5 py-3">
              {[0, 1, 2].map((i) => (
                <span key={i} className="anim-typing-dot block h-1.5 w-1.5 rounded-full bg-[#D3C2EE]" style={{ animationDelay: `${i * 0.16}s` }} />
              ))}
            </div>
          </div>
        )}

        {state.offline && (
          <div className="anim-fade-soft mt-3 flex flex-col items-center gap-2 rounded-2xl border border-[#D3C2EE]/20 bg-white/5 px-4 py-3 text-center">
            <p className="text-[12.5px] text-[#C6B3D8]">Hatsuki is offline in this simulation.</p>
            <button
              type="button"
              onClick={startNewConversation}
              className="rounded-full bg-gradient-to-r from-[#6E55A0] to-[#5D418A] px-4 py-2 text-[12.5px] font-semibold text-white transition active:scale-95"
            >
              Start a new conversation
            </button>
          </div>
        )}
      </div>

      {/* Quick replies + input */}
      <div className="shrink-0 border-t border-white/10 bg-[#120B20]/90 px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-2 backdrop-blur-md">
        {online && !typing && (
          <div className="no-scrollbar -mx-1 mb-2 flex gap-1.5 overflow-x-auto px-1 pb-1">
            {QUICK_REPLIES.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => send(q)}
                className="shrink-0 rounded-full border border-[#D3C2EE]/25 bg-white/5 px-3 py-1 text-[12px] text-[#E7DCEC] transition hover:bg-white/10 active:scale-95"
              >
                {q}
              </button>
            ))}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(draft);
          }}
          className="flex items-center gap-2"
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={!online}
            maxLength={280}
            placeholder={online ? "Type a message" : "Hatsuki is offline"}
            aria-label="Message"
            className="min-w-0 flex-1 rounded-full border border-white/12 bg-[#1A1230] px-4 py-2.5 text-[14px] text-[#FBF7FE] outline-none placeholder:text-[#8E80A8] focus:border-[#E8B4CB]/50 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!online || !draft.trim() || typing}
            aria-label="Send message"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#A992D2] to-[#7A5DB8] text-[#140B24] transition active:scale-90 disabled:opacity-40"
          >
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}
