/**
 * "The Messages That Lead to You". Written in the sender's own voice; these are the lines as
 * supplied, not embellished. The sender is Hatsuki. Nothing here claims a specific real event.
 */

export const SENDER = { id: "hatsuki", name: "Hatsuki", handle: "@hatsuki" } as const;

/** The gap between notifications, in milliseconds. */
export const DELIVERY_INTERVAL_MS = 10_000;

export const CONVERSATION_TITLES = [
  "A normal day",
  "A little more personal",
  "Something I haven't said",
  "The surprise",
] as const;

export const SECRET_DOCUMENT = {
  id: "secret-anniversary-letter",
  url: "pocketgarden://documents/secret-anniversary-letter",
  title: "To The Person I Keep Choosing — An Anniversary Letter",
  subtitle: "February 25, 2024 — A story that is still being written.",
  linkLabel: "[ OPEN YOUR LETTER ♡ ]",
} as const;

export type ScriptKind = "text" | "link" | "sign";

export interface ScriptMessage {
  id: string;
  /** Index into CONVERSATION_TITLES; the final letter block uses index 4. */
  conv: number;
  text: string;
  kind: ScriptKind;
}

export const SCRIPT: ScriptMessage[] = [
  { id: "m01", conv: 0, kind: "text", text: "Heyyy, ikaw ba 'yan? HAHAHA." },
  { id: "m02", conv: 0, kind: "text", text: "I don't know if you're busy right now, pero may gusto lang sana akong gawin." },
  { id: "m03", conv: 0, kind: "text", text: "Don't worry, wala namang bad news. I promise." },
  { id: "m04", conv: 0, kind: "text", text: "Actually, I just wanted to talk to you for a little while." },
  { id: "m05", conv: 0, kind: "text", text: "Alam mo, sometimes I have so many things in my head na hindi ko naman nasasabi lahat." },
  { id: "m06", conv: 1, kind: "text", text: "I was thinking about us earlier." },
  { id: "m07", conv: 1, kind: "text", text: "Ang dami na rin pala nating pinagdaanan, no?" },
  { id: "m08", conv: 1, kind: "text", text: "There were days na everything felt easy, and there were days na hindi natin alam kung paano aayusin yung mga bagay." },
  { id: "m09", conv: 1, kind: "text", text: "But somehow, we're still here." },
  { id: "m10", conv: 1, kind: "text", text: "And I don't want you to think na I don't appreciate that." },
  { id: "m11", conv: 2, kind: "text", text: "I know I'm not always the best at expressing myself." },
  { id: "m12", conv: 2, kind: "text", text: "Sometimes I get quiet, sometimes I overthink, and sometimes I don't know how to explain what's going on inside my head." },
  { id: "m13", conv: 2, kind: "text", text: "But one thing I want you to know is that I never want you to feel like you're not important to me." },
  { id: "m14", conv: 2, kind: "text", text: "You are. More than I probably show sometimes." },
  { id: "m15", conv: 2, kind: "text", text: "I wish I could put all the things I want to tell you into one message." },
  { id: "m16", conv: 3, kind: "text", text: "Actually, I tried doing exactly that." },
  { id: "m17", conv: 3, kind: "text", text: "I made something. Not just another message, not just another random file." },
  { id: "m18", conv: 3, kind: "text", text: "It's something I want you to take your time reading." },
  { id: "m19", conv: 3, kind: "text", text: "I don't want to spoil what's inside, so I'll let you discover it yourself." },
  { id: "m20", conv: 3, kind: "text", text: "I think I've said enough here. There's something waiting for you." },
  { id: "f01", conv: 4, kind: "text", text: "I wrote everything somewhere else because some feelings deserve more than a little chat bubble." },
  { id: "f02", conv: 4, kind: "text", text: "I hope you'll read it until the end." },
  { id: "f03", conv: 4, kind: "text", text: "I made it for you, and only you." },
  { id: "f04", conv: 4, kind: "link", text: "" },
  { id: "f05", conv: 4, kind: "sign", text: "Still you. Always you." },
];

/** Suggested replies offered after each conversation. Index matches CONVERSATION_TITLES. */
export const SUGGESTED_REPLIES: Record<number, string[]> = {
  0: ["Ano na naman 'yan? HAHAHA", "I'm listening, baby.", "Tell meee."],
  1: ["Awww, bakit naman?", "I love you.", "I'm still here."],
  2: ["You don't have to be perfect.", "I understand you.", "Then tell me everything."],
};

/**
 * Hatsuki's answer to each suggested reply. Empty until the owner supplies her lines, so nothing
 * is invented here. An empty answer means the sequence simply moves on.
 */
export const REPLY_RESPONSES: Record<string, string> = {};

/** Answer to a free-typed reply. Empty until supplied. */
export const FREE_REPLY_RESPONSE = "";
