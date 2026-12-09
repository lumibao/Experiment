import { useEffect, useRef, useState } from "react";
import { Delete } from "lucide-react";
import { sound } from "../sound";
import { PASSCODE_LENGTH } from "../security/passcode";

interface PasscodeEntryProps {
  title: string;
  subtitle?: string;
  /** Returns an error message to show, or null when the code is accepted. */
  verify: (code: string) => Promise<string | null>;
  /** Called with the accepted code once the indicators have finished their confirmation animation. */
  onSuccess: (code: string) => void;
  onCancel?: () => void;
}

const vibrate = (pattern: number | number[]) => {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Haptics are optional.
  }
};

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

/**
 * Six-digit passcode pad. Wrong codes shake the indicators, show a message and clear the entry.
 * Correct codes light the indicators before handing over. Works with touch and the keyboard.
 */
export function PasscodeEntry({ title, subtitle, verify, onSuccess, onCancel }: PasscodeEntryProps) {
  const [digits, setDigits] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [accepted, setAccepted] = useState(false);
  const digitsRef = useRef("");
  const busy = useRef(false);

  const setCode = (next: string) => {
    digitsRef.current = next;
    setDigits(next);
  };

  const submit = async (code: string) => {
    busy.current = true;
    let problem: string | null;
    try {
      problem = await verify(code);
    } catch {
      problem = "Something went wrong. Try again.";
    }
    if (problem) {
      setError(problem);
      setShake((n) => n + 1);
      vibrate([30, 60, 30]);
      window.setTimeout(() => {
        setCode("");
        busy.current = false;
      }, 480);
      return;
    }
    setAccepted(true);
    vibrate(12);
    window.setTimeout(() => onSuccess(code), 420);
  };

  const press = (digit: string) => {
    if (busy.current) return;
    const current = digitsRef.current;
    if (current.length >= PASSCODE_LENGTH) return;
    const next = current + digit;
    setError(null);
    setCode(next);
    sound.tap();
    vibrate(8);
    if (next.length === PASSCODE_LENGTH) void submit(next);
  };

  const back = () => {
    if (busy.current) return;
    setCode(digitsRef.current.slice(0, -1));
    vibrate(6);
  };

  const clear = () => {
    if (busy.current) return;
    setCode("");
    setError(null);
  };

  // Latest handlers for the keyboard listener, which is attached once.
  const handlers = useRef({ press, back, onCancel });
  handlers.current = { press, back, onCancel };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) handlers.current.press(e.key);
      else if (e.key === "Backspace") handlers.current.back();
      else if (e.key === "Escape") handlers.current.onCancel?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const filled = digits.length;
  const key = (d: string) => (
    <button
      key={d}
      type="button"
      onClick={() => press(d)}
      aria-label={d}
      className="grid h-[64px] w-[64px] place-items-center rounded-full border border-white/12 bg-white/[0.06] font-vt text-[30px] leading-none text-[#F6EEDC] transition-transform duration-100 active:scale-90 active:bg-white/20"
    >
      {d}
    </button>
  );

  return (
    <div className="anim-pass-in relative flex min-h-0 flex-1 flex-col items-center px-6 pb-6 pt-9 text-center">
      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="absolute left-4 top-3 rounded-full px-3 py-1 font-vt text-[16px] text-[#D3C2EE] transition active:scale-95"
        >
          Cancel
        </button>
      )}

      <p className="font-vt text-[15px] tracking-wide text-[#C6B3D8]">{subtitle ?? "Six digits"}</p>
      <h1 className="mt-1 font-vt text-[30px] leading-tight text-[#F6EEDC]">{title}</h1>

      {/* Six indicators. Shaking restarts by changing the key. */}
      <div
        key={shake}
        role="group"
        aria-label={`${PASSCODE_LENGTH}-digit passcode, ${filled} entered`}
        className={`mt-7 flex gap-4 ${shake > 0 ? "anim-pass-shake" : ""}`}
      >
        {Array.from({ length: PASSCODE_LENGTH }, (_, i) => {
          const on = i < filled;
          return (
            <span
              key={i}
              aria-hidden="true"
              className={`h-[14px] w-[14px] rounded-full border transition-[transform,background-color,border-color,box-shadow] duration-200 ${
                on
                  ? accepted
                    ? "scale-110 border-[#9FD3C7] bg-[#9FD3C7] shadow-[0_0_14px_rgba(159,211,199,0.7)]"
                    : "scale-110 border-[#E8B4CB] bg-[#E8B4CB] shadow-[0_0_10px_rgba(232,180,203,0.55)]"
                  : "border-[#C6B3D8]/60 bg-transparent"
              }`}
            />
          );
        })}
      </div>

      <p role="alert" aria-live="assertive" className="mt-4 min-h-[22px] font-vt text-[17px] text-[#F3B6C8]">
        {error ?? ""}
      </p>

      <div className="mt-3 grid grid-cols-3 gap-x-5 gap-y-4">
        {KEYS.map(key)}
        <button
          type="button"
          onClick={clear}
          aria-label="Clear passcode"
          className="grid h-[64px] w-[64px] place-items-center rounded-full font-vt text-[17px] text-[#C6B3D8] transition-transform duration-100 active:scale-90"
        >
          Clear
        </button>
        {key("0")}
        <button
          type="button"
          onClick={back}
          aria-label="Delete last digit"
          className="grid h-[64px] w-[64px] place-items-center rounded-full text-[#C6B3D8] transition-transform duration-100 active:scale-90"
        >
          <Delete size={22} />
        </button>
      </div>
    </div>
  );
}
