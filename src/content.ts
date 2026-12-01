/* ============================================================
   CONTENT — the small words you see around the phone.
   Edit these freely. Long letters live in types.ts, the
   gallery captions in gallerySeed.ts.
   ============================================================ */

export const HOME_GREETING = "oh, you found my little place.";
export const HOME_GREETING_SUB = "tap around, there's something here for you.";

/** Shown on the lock screen (the big, editable line). Users can edit it in-app too. */
export const DEFAULT_LOCK_GREETING = "a little world i kept for you ♡";

/** Time-of-day lines shown above the editable lock-screen greeting. */
export const TIME_GREETINGS = {
  morning: "good morning, sleepy love",
  afternoon: "good afternoon, my favourite person",
  evening: "good evening, love",
  night: "still up? i'm glad it's you",
} as const;

export const LOCK_NOTIFICATION = "a letter is waiting for you in Letters ♡";

/* ----- little discoveries on the Home Screen ----- */
export const STAR_NOTE =
  "psst — you found the loose star. i hid it here because you always notice small things first.";
export const HOLD_NOTE = "held on purpose. like everything in this little garden.";
