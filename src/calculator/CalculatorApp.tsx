import { useEffect, useReducer } from "react";
import { ArrowLeft } from "lucide-react";
import { sound } from "../sound";
import { INITIAL_CALC, press, type CalcKey, type CalcState } from "./calc";

interface CalculatorAppProps {
  onBack: () => void;
}

type Button = { key: CalcKey; label: string; kind: "digit" | "op" | "util" | "equals"; wide?: boolean };

// Rows top to bottom, as on a standard pocket calculator.
const KEYPAD: Button[][] = [
  [
    { key: "C", label: "AC", kind: "util" },
    { key: "±", label: "±", kind: "util" },
    { key: "%", label: "%", kind: "util" },
    { key: "÷", label: "÷", kind: "op" },
  ],
  [
    { key: "7", label: "7", kind: "digit" },
    { key: "8", label: "8", kind: "digit" },
    { key: "9", label: "9", kind: "digit" },
    { key: "×", label: "×", kind: "op" },
  ],
  [
    { key: "4", label: "4", kind: "digit" },
    { key: "5", label: "5", kind: "digit" },
    { key: "6", label: "6", kind: "digit" },
    { key: "−", label: "−", kind: "op" },
  ],
  [
    { key: "1", label: "1", kind: "digit" },
    { key: "2", label: "2", kind: "digit" },
    { key: "3", label: "3", kind: "digit" },
    { key: "+", label: "+", kind: "op" },
  ],
  [
    { key: "0", label: "0", kind: "digit", wide: true },
    { key: ".", label: ".", kind: "digit" },
    { key: "=", label: "=", kind: "equals" },
  ],
];

const KEY_ALIASES: Record<string, CalcKey> = {
  "*": "×",
  "/": "÷",
  "-": "−",
  "+": "+",
  Enter: "=",
  "=": "=",
  Backspace: "⌫",
  Escape: "C",
  Delete: "C",
  ".": ".",
  ",": ".",
  "%": "%",
};

/** Shows the pending operation above the number, e.g. "12 +". */
function trail(state: CalcState): string {
  if (state.error || state.stored === null || state.operator === null) return "";
  const stored = Number(state.stored.toPrecision(12));
  return `${stored} ${state.operator}`;
}

/** Calculator: a pocket calculator with a keypad, backspace and keyboard input. */
export function CalculatorApp({ onBack }: CalculatorAppProps) {
  const [state, dispatch] = useReducer((s: CalcState, key: CalcKey) => press(s, key), INITIAL_CALC);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        dispatch(e.key as CalcKey);
        return;
      }
      const mapped = KEY_ALIASES[e.key];
      if (mapped) {
        e.preventDefault();
        dispatch(mapped);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const tapKey = (key: CalcKey) => {
    sound.tap();
    dispatch(key);
  };

  const display = state.error ?? state.current;
  const long = display.length > 9;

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

      <section aria-label="Calculator" className="flex min-h-0 flex-1 flex-col px-4 pb-4">
        <div
          aria-live="polite"
          className="flex min-h-[124px] flex-col items-end justify-end rounded-[22px] border border-white/10 bg-white/[0.035] px-5 pb-4 pt-3"
        >
          <p className="h-5 font-vt text-[16px] text-[#A992D2]" data-testid="calc-trail">
            {trail(state)}
          </p>
          <p
            className={`mt-1 w-full break-all text-right font-vt leading-none text-[#F6EEDC] ${long ? "text-[38px]" : "text-[54px]"}`}
            data-testid="calc-display"
          >
            {display}
          </p>
        </div>

        <div className="mt-4 grid flex-1 grid-cols-4 gap-3" role="group" aria-label="Keypad">
          {KEYPAD.flatMap((row) =>
            row.map((btn) => {
              const active = btn.kind === "op" && state.operator === btn.key && state.replaceNext;
              const tone =
                btn.kind === "equals"
                  ? "bg-[#E8B4CB] text-[#24153B]"
                  : btn.kind === "op"
                    ? active
                      ? "bg-[#F3E6C8] text-[#24153B]"
                      : "bg-[#8C64AE] text-white"
                    : btn.kind === "util"
                      ? "bg-[#D3C2EE]/85 text-[#24153B]"
                      : "bg-white/[0.07] text-[#F6EEDC] border border-white/10";
              return (
                <button
                  key={`${btn.key}-${btn.label}`}
                  type="button"
                  aria-label={btn.label === "AC" ? "All clear" : btn.label}
                  onClick={() => tapKey(btn.key)}
                  className={`flex h-[60px] items-center justify-center rounded-[18px] font-vt text-[26px] leading-none shadow-[0_6px_14px_rgba(0,0,0,0.28)] transition active:scale-95 ${tone} ${
                    btn.wide ? "col-span-2 justify-start pl-7" : ""
                  }`}
                >
                  {btn.label}
                </button>
              );
            })
          )}
        </div>
        <p className="mt-3 text-center font-vt text-[13px] text-[#A992D2]/80">Keyboard works too: digits, + − * /, Enter, Backspace, Esc.</p>
      </section>
    </div>
  );
}
