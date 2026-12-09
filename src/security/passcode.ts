/**
 * Privacy lock for the virtual phone.
 *
 * This is an application-level lock. It keeps the phone's screen private from someone casually
 * picking up the device. It is NOT device-grade security: anyone who can inspect or modify the
 * app's files or storage can get past it. The stored value is a salted hash, never the plain code.
 *
 * Where the browser offers SubtleCrypto, the code is hashed with SHA-256. Where it does not,
 * a weaker fallback hash is used and marked as such in the saved record.
 */

export const DEFAULT_PASSCODE = "101395";
export const PASSCODE_LENGTH = 6;

const STORE_KEY = "pocket_garden_passcode_v1";
const PATTERN = /^\d{6}$/;

type HashMethod = "sha256" | "fnv1a";

interface PasscodeRecord {
  version: 1;
  method: HashMethod;
  salt: string;
  hash: string;
}

export const isWellFormedPasscode = (code: string): boolean => PATTERN.test(code);

const toHex = (bytes: ArrayBuffer | Uint8Array): string =>
  Array.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

function subtle(): SubtleCrypto | null {
  return typeof globalThis.crypto !== "undefined" && globalThis.crypto.subtle ? globalThis.crypto.subtle : null;
}

async function hashWith(method: HashMethod, salt: string, code: string): Promise<string | null> {
  const text = `${salt}:${code}`;
  if (method === "fnv1a") return fnv1a(text);
  const s = subtle();
  if (!s) return null; // Saved with SHA-256 but this browser cannot compute it: cannot verify.
  return toHex(await s.digest("SHA-256", new TextEncoder().encode(text)));
}

function readRecord(): PasscodeRecord | null {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const r = JSON.parse(raw) as Partial<PasscodeRecord>;
    if (r && r.version === 1 && (r.method === "sha256" || r.method === "fnv1a") && typeof r.salt === "string" && typeof r.hash === "string") {
      return r as PasscodeRecord;
    }
    return null;
  } catch {
    return null;
  }
}

async function writeRecord(code: string): Promise<void> {
  const saltBytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(saltBytes);
  const salt = toHex(saltBytes);
  const method: HashMethod = subtle() ? "sha256" : "fnv1a";
  const hash = (await hashWith(method, salt, code)) ?? "";
  const record: PasscodeRecord = { version: 1, method, salt, hash };
  // Throws if storage is full or blocked; callers report that to the user.
  localStorage.setItem(STORE_KEY, JSON.stringify(record));
}

/** Saves the default passcode the first time the phone is used. */
export async function ensurePasscode(): Promise<void> {
  if (!readRecord()) {
    try {
      await writeRecord(DEFAULT_PASSCODE);
    } catch {
      // Storage blocked: verification below will simply fail, and the user is told.
    }
  }
}

export async function verifyPasscode(code: string): Promise<boolean> {
  if (!isWellFormedPasscode(code)) return false;
  await ensurePasscode();
  const record = readRecord();
  if (!record) return false;
  const candidate = await hashWith(record.method, record.salt, code);
  return candidate !== null && candidate === record.hash;
}

/** Replaces the passcode. The caller must have already confirmed the current one. */
export async function setPasscode(code: string): Promise<void> {
  if (!isWellFormedPasscode(code)) throw new Error("Passcode must be six digits.");
  await writeRecord(code);
}
