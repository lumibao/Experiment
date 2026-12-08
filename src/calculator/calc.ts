/**
 * Calculator logic, kept free of React so it can be tested on its own.
 * One operator at a time, applied left to right (like a basic pocket calculator).
 */

export type Operator = "+" | "−" | "×" | "÷";

export type CalcKey =
  | "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9"
  | "."
  | "+" | "−" | "×" | "÷"
  | "=" | "C" | "⌫" | "±" | "%";

export interface CalcState {
  /** Number being typed or the latest result, as shown on the display. */
  current: string;
  /** Value waiting for the operator to be applied, or null. */
  stored: number | null;
  operator: Operator | null;
  /** True right after an operator or "=": the next digit starts a new number. */
  replaceNext: boolean;
  /** True right after "=": pressing an operator continues from the result. */
  justEvaluated: boolean;
  /** Last operation, so pressing "=" again repeats it (2 × 3 = 6, = 18). */
  repeat: { operator: Operator; operand: number } | null;
  error: string | null;
}

export const INITIAL_CALC: CalcState = {
  current: "0",
  stored: null,
  operator: null,
  replaceNext: false,
  justEvaluated: false,
  repeat: null,
  error: null,
};

/** Longest number that fits on the display, in digits. */
export const MAX_DIGITS = 12;

const OPERATORS: readonly Operator[] = ["+", "−", "×", "÷"];

export function isOperator(key: string): key is Operator {
  return (OPERATORS as readonly string[]).includes(key);
}

/** Apply a binary operator. Division by zero returns null. */
export function apply(a: number, op: Operator, b: number): number | null {
  switch (op) {
    case "+":
      return a + b;
    case "−":
      return a - b;
    case "×":
      return a * b;
    case "÷":
      return b === 0 ? null : a / b;
  }
}

/**
 * Round to the display precision, so 0.1 + 0.2 shows 0.3 and not 0.30000000000000004.
 * Very large or very small results switch to exponent form.
 */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  if (value === 0) return "0";
  const abs = Math.abs(value);
  if (abs >= 1e12 || abs < 1e-9) {
    return Number(value.toPrecision(9)).toExponential().replace("e+", "e");
  }
  const rounded = Number(value.toPrecision(MAX_DIGITS));
  return String(rounded);
}

function digitsOnly(text: string): number {
  return text.replace(/[^0-9]/g, "").length;
}

/** Start from a clean state, keeping the display's error out of the way. */
function clear(): CalcState {
  return { ...INITIAL_CALC };
}

function typeDigit(state: CalcState, digit: string): CalcState {
  if (state.replaceNext || state.current === "0") {
    if (state.replaceNext) {
      return { ...state, current: digit, replaceNext: false, justEvaluated: false };
    }
    return { ...state, current: digit, justEvaluated: false };
  }
  if (digitsOnly(state.current) >= MAX_DIGITS) return state;
  return { ...state, current: state.current + digit, justEvaluated: false };
}

function typeDecimal(state: CalcState): CalcState {
  if (state.replaceNext) {
    return { ...state, current: "0.", replaceNext: false, justEvaluated: false };
  }
  if (state.current.includes(".")) return state;
  return { ...state, current: state.current + ".", justEvaluated: false };
}

/** The number currently on the display as a real value. */
function currentValue(state: CalcState): number {
  return Number(state.current);
}

/** Resolve the pending operation into `stored`, or report an error. */
function settle(state: CalcState): CalcState {
  if (state.stored === null || state.operator === null) return state;
  const result = apply(state.stored, state.operator, currentValue(state));
  if (result === null) return { ...clear(), error: "Can't divide by zero" };
  return { ...state, stored: result, current: formatNumber(result) };
}

function pressOperator(state: CalcState, op: Operator): CalcState {
  if (state.replaceNext && state.operator !== null && !state.justEvaluated) {
    // Changing your mind about the operator: "5 + ×" keeps "5 ×".
    return { ...state, operator: op };
  }
  const base = state.stored === null ? { ...state, stored: currentValue(state) } : settle(state);
  if (base.error) return base;
  return { ...base, operator: op, replaceNext: true, justEvaluated: false };
}

function pressEquals(state: CalcState): CalcState {
  if (state.operator !== null && state.stored !== null) {
    const repeat = { operator: state.operator, operand: currentValue(state) };
    const settled = settle(state);
    if (settled.error) return settled;
    return { ...settled, stored: null, operator: null, replaceNext: true, justEvaluated: true, repeat };
  }
  // Nothing pending: repeat the last operation on the current result.
  if (state.repeat === null) return state;
  const result = apply(currentValue(state), state.repeat.operator, state.repeat.operand);
  if (result === null) return { ...clear(), error: "Can't divide by zero" };
  return { ...state, current: formatNumber(result), replaceNext: true, justEvaluated: true };
}

/** Pure reducer: one key press in, the next state out. */
export function press(state: CalcState, key: CalcKey): CalcState {
  if (state.error && key !== "C") return state;
  if (key === "C") return clear();

  if (/^[0-9]$/.test(key)) return typeDigit(state, key);
  if (key === ".") return typeDecimal(state);
  if (isOperator(key)) return pressOperator(state, key);
  if (key === "=") return pressEquals(state);

  if (key === "⌫") {
    if (state.replaceNext || state.justEvaluated) return state;
    const next = state.current.length > 1 ? state.current.slice(0, -1) : "0";
    return { ...state, current: next === "-" ? "0" : next };
  }
  if (key === "±") {
    if (state.current === "0") return state;
    const next = state.current.startsWith("-") ? state.current.slice(1) : "-" + state.current;
    return { ...state, current: next, replaceNext: false };
  }
  if (key === "%") {
    // In "200 + 10%" the 10% is taken of the stored 200, which gives 20.
    const fraction = currentValue(state) / 100;
    const value = state.stored !== null && state.operator !== null ? state.stored * fraction : fraction;
    return { ...state, current: formatNumber(value), replaceNext: false, justEvaluated: false };
  }
  return state;
}

/** Run a whole sequence of keys. Useful for tests and keyboard macros. */
export function run(keys: CalcKey[]): CalcState {
  return keys.reduce(press, INITIAL_CALC);
}
