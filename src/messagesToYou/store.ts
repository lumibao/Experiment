import { DELIVERY_INTERVAL_MS, FREE_REPLY_RESPONSE, REPLY_RESPONSES, SCRIPT, SENDER, SUGGESTED_REPLIES, type ScriptMessage } from "./script";

/**
 * Progress for "The Messages That Lead to You". Everything here is saved in this browser, so
 * closing and reopening the phone resumes the sequence instead of restarting or repeating it.
 *
 * Branching: when a conversation ends with suggested replies, the sequence holds until she
 * answers. Her answer shapes the next beat (a short pause, then the next conversation). If she
 * does not answer, the sequence resumes after HOLD_MS so it never stalls.
 */

export const MTU_KEY = "pg:messages-to-you:v1";
export const HOLD_MS = 90_000;
export const RESPONSE_PAUSE_MS = 3_000;

export interface Delivered {
  id: string;
  from: "hatsuki" | "her";
  text: string;
  at: number;
  conv: number;
  kind: "text" | "link" | "sign" | "response" | "reply";
}

export interface MtuState {
  version: 1;
  startedAt: number | null;
  /** Index of the next scripted message to deliver. */
  cursor: number;
  /** When the next scripted message is due (ms), or null while holding for a reply. */
  dueAt: number | null;
  /** Conversation whose suggested replies are being waited on, if any. */
  holdConv: number | null;
  holdUntil: number | null;
  delivered: Delivered[];
  /** Conversations whose suggested replies she has already answered. */
  answered: number[];
  replayCount: number;
}

export const emptyMtuState = (): MtuState => ({
  version: 1,
  startedAt: null,
  cursor: 0,
  dueAt: null,
  holdConv: null,
  holdUntil: null,
  delivered: [],
  answered: [],
  replayCount: 0,
});

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export function loadMtuState(): MtuState {
  try {
    const raw = localStorage.getItem(MTU_KEY);
    if (!raw) return emptyMtuState();
    const p = JSON.parse(raw) as Partial<MtuState>;
    const base = emptyMtuState();
    const delivered = Array.isArray(p.delivered)
      ? p.delivered.filter((d): d is Delivered => !!d && typeof d.id === "string" && typeof d.text === "string" && isNum(d.at))
      : [];
    const cursor = isNum(p.cursor) && p.cursor >= 0 && p.cursor <= SCRIPT.length ? p.cursor : 0;
    return {
      version: 1,
      startedAt: isNum(p.startedAt) ? p.startedAt : null,
      cursor,
      dueAt: isNum(p.dueAt) ? p.dueAt : null,
      holdConv: isNum(p.holdConv) ? p.holdConv : null,
      holdUntil: isNum(p.holdUntil) ? p.holdUntil : null,
      delivered,
      answered: Array.isArray(p.answered) ? p.answered.filter(isNum) : base.answered,
      replayCount: isNum(p.replayCount) ? p.replayCount : 0,
    };
  } catch {
    return emptyMtuState();
  }
}

export function saveMtuState(state: MtuState): void {
  try {
    localStorage.setItem(MTU_KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: progress continues for this visit.
  }
}

const toDelivered = (m: ScriptMessage, at: number): Delivered => ({
  id: m.id,
  from: "hatsuki",
  text: m.text,
  at,
  conv: m.conv,
  kind: m.kind,
});

/** Conversation index that ends at script position `i`, if suggested replies follow it. */
function holdAfter(i: number, answered: number[]): number | null {
  const m = SCRIPT[i];
  const next = SCRIPT[i + 1];
  if (!m || !next || next.conv === m.conv) return null;
  if (!SUGGESTED_REPLIES[m.conv] || answered.includes(m.conv)) return null;
  return m.conv;
}

/** Starts the sequence: the first message arrives straight away, the rest on the interval. */
export function startMtu(state: MtuState, now: number): { state: MtuState; arrived: Delivered[] } {
  if (state.startedAt !== null) return { state, arrived: [] };
  const item = toDelivered(SCRIPT[0], now);
  return {
    state: { ...state, startedAt: now, cursor: 1, dueAt: now + DELIVERY_INTERVAL_MS, delivered: [...state.delivered, item] },
    arrived: [item],
  };
}

/** Delivers the next scripted message if it is due, or releases a hold that has timed out. */
export function advanceMtu(state: MtuState, now: number): { state: MtuState; arrived: Delivered[] } {
  if (state.startedAt === null || state.cursor >= SCRIPT.length) return { state, arrived: [] };
  if (state.dueAt === null) {
    if (state.holdConv !== null && state.holdUntil !== null && now >= state.holdUntil) {
      // Nobody answered in time: carry on as if the reply had been "keep going".
      return { state: { ...state, holdConv: null, holdUntil: null, dueAt: now }, arrived: [] };
    }
    return { state, arrived: [] };
  }
  if (now < state.dueAt) return { state, arrived: [] };

  const item = toDelivered(SCRIPT[state.cursor], now);
  const cursor = state.cursor + 1;
  const hold = holdAfter(state.cursor, state.answered);
  const next: MtuState = {
    ...state,
    cursor,
    delivered: [...state.delivered, item],
    dueAt: null,
    holdConv: null,
    holdUntil: null,
  };
  if (hold !== null) {
    next.holdConv = hold;
    next.holdUntil = now + HOLD_MS;
  } else if (cursor < SCRIPT.length) {
    next.dueAt = now + DELIVERY_INTERVAL_MS;
  }
  return { state: next, arrived: [item] };
}

export const isFinished = (state: MtuState) => state.startedAt !== null && state.cursor >= SCRIPT.length;

/** Conversation whose suggested replies are open right now, if any. */
export function openReplyConversation(state: MtuState): number | null {
  if (state.holdConv === null) return null;
  if (state.answered.includes(state.holdConv)) return null;
  return state.holdConv;
}

/** Records her reply and Hatsuki's answer. Answering a held conversation releases the sequence. */
export function reply(state: MtuState, text: string, now: number, conv: number | null, suggested: boolean): MtuState {
  const clean = text.trim().slice(0, 240);
  if (!clean) return state;
  const held = conv !== null && state.holdConv === conv;
  const mine: Delivered = { id: `r-${now.toString(36)}`, from: "her", text: clean, at: now, conv: conv ?? 0, kind: "reply" };
  const answer = suggested ? REPLY_RESPONSES[clean] ?? "" : FREE_REPLY_RESPONSE;
  const response: Delivered | null = answer
    ? { id: `a-${now.toString(36)}`, from: "hatsuki", text: answer, at: now + 1, conv: conv ?? 0, kind: "response" }
    : null;
  const next: MtuState = {
    ...state,
    answered: conv !== null && !state.answered.includes(conv) ? [...state.answered, conv] : state.answered,
    delivered: [...state.delivered, mine, ...(response ? [response] : [])],
  };
  if (held) {
    next.holdConv = null;
    next.holdUntil = null;
    next.dueAt = now + RESPONSE_PAUSE_MS;
  }
  return next;
}

/** Starts again from the first message. Keeps the unlocked letter; nothing is duplicated. */
export function replayMtu(state: MtuState, now: number): MtuState {
  const restarted = { ...emptyMtuState(), replayCount: state.replayCount + 1 };
  return startMtu(restarted, now).state;
}

export const suggestedFor = (conv: number | null): string[] => (conv !== null ? SUGGESTED_REPLIES[conv] ?? [] : []);
export { SENDER };
