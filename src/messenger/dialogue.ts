/**
 * Offline conversation engine for the Hatsuki simulation. Everything is written
 * in advance and runs on this device. No external AI service is contacted, and
 * the character never claims to know what the real Hatsuki is doing, never
 * invents personal events, and never claims to be connected to his account.
 *
 * Replies read the recent conversation, so they can pick up what the player
 * just said, remember the topic from earlier, answer a question Hatsuki asked,
 * and sometimes send a quick reaction before the main message.
 */

export const SIMULATION_LABEL = "Hatsuki · AI simulation";

/** Active time (only while the chat is open and visible) before he goes offline. */
export const SESSION_ACTIVE_MS = 4 * 60 * 1000;

export const OFFLINE_MESSAGE = "Ay, may gagawin pa pala ako HAHAHA. Balik ako mamaya, ha!";

export const GREETING_LINES = [
  "Uy, ikaw pala! Kamusta ka?",
  "Hi! Ako 'to, si Hatsuki (simulation version HAHAHA). Anong balita?",
];

export const QUICK_REPLIES = ["Kamusta ka?", "Kain na tayo?", "Tara, laro tayo", "Kwento ka naman", "Paborito mong kanta?"];

export interface ChatLine {
  from: "me" | "hatsuki";
  text: string;
}

type Intent =
  | "greet"
  | "howAreYou"
  | "identity"
  | "love"
  | "thanks"
  | "sorry"
  | "bye"
  | "laugh"
  | "sad"
  | "happy"
  | "praise"
  | "food"
  | "game"
  | "music"
  | "garden"
  | "bored"
  | "story"
  | "yes"
  | "no";

// Phrases are matched on whole words; the input is padded with spaces first.
const PATTERNS: Record<Intent, string[]> = {
  greet: ["hi", "hello", "hey", "uy", "yo", "good morning", "good evening", "good afternoon"],
  howAreYou: ["how are you", "kumusta ka", "kamusta ka", "kamusta ikaw", "ikaw kamusta", "ayos ka", "okay ka", "ok ka"],
  identity: ["ai", "bot", "real ka", "totoo ka", "real ba", "sino ka", "who are you", "tao ka ba", "ikaw ba talaga"],
  love: ["crush", "mahal kita", "love you", "i love you", "ligawan", "girlfriend", "boyfriend", "jowa", "kiss"],
  thanks: ["salamat", "thank", "thanks", "thx", "ty"],
  sorry: ["sorry", "pasensya", "patawad", "my bad"],
  bye: ["bye", "paalam", "goodnight", "good night", "gn", "tulog na", "alis na", "babay", "see you"],
  laugh: ["haha", "hahaha", "lol", "lmao", "hehe", "natawa", "nakakatawa", "funny"],
  sad: ["malungkot", "lungkot", "nalulungkot", "sad", "pagod", "tired", "stress", "stressed", "miss", "hirap", "ayoko na"],
  happy: ["masaya", "saya", "excited", "yehey", "yay", "nakakatuwa", "nice"],
  praise: ["galing", "magaling", "ganda", "maganda", "pogi", "cute", "cool", "great", "ang galing mo", "ang ganda mo"],
  food: ["kain", "kainin", "gutom", "food", "merienda", "meryenda", "lunch", "dinner", "breakfast", "snack", "kanin", "ulam"],
  game: ["game", "laro", "adventure", "arcade", "quest", "level", "mapa", "boss"],
  music: ["kanta", "music", "song", "playlist", "tugtog"],
  garden: ["garden", "tulip", "bulaklak", "flower", "mystery", "sikreto", "secret", "moon"],
  bored: ["bored", "boring", "nakakaboring", "wala magawa", "wala ako magawa"],
  story: ["kwento", "story", "kwentuhan"],
  yes: ["oo", "opo", "yes", "yep", "yup", "oo nga", "tama", "sige", "tara", "oks", "ok", "okay", "sure"],
  no: ["hindi", "no", "nope", "ayaw", "wala"],
};

const QUESTION_START = /^(what|who|where|when|why|how|bakit|paano|ano|anong|sino|saan|kailan|ilan|pwede ba|can you|do you|are you)\b/;

const STOP_WORDS = new Set([
  "ang", "ng", "sa", "ko", "mo", "ako", "ikaw", "ka", "na", "yung", "yun", "po", "nga", "naman", "the", "a", "an",
  "is", "to", "i", "my", "your", "lang", "ba", "pa", "ay", "si", "mga", "may", "sa", "de", "din", "rin", "kasi",
  "and", "or", "it", "of", "for", "in", "on", "at", "be", "so", "pero", "dito", "dyan", "diyan", "ito", "iyon",
  "siya", "kami", "tayo", "natin", "namin", "akin", "like", "just", "um", "uh", "tapos",
]);

const ANSWER_WORDS = new Set([
  "oo", "opo", "yes", "yep", "yup", "tama", "sige", "tara", "oks", "ok", "okay", "sure", "hindi", "no", "nope", "ayaw", "wala",
]);

const NOT_NAMES = new Set([
  "ok", "okay", "bored", "fine", "good", "sad", "happy", "tired", "pagod", "hungry", "gutom", "lang", "nga", "masaya",
  "malungkot", "excited", "ready", "here", "back", "new", "sorry", "lonely", "busy", "lost", "in", "from", "going",
  "not", "a", "an", "the", "si", "pa", "lang", "ulit", "dito", "nandito", "also", "so", "very", "super",
]);

const POOLS = {
  greet: [
    "Uy, hi! Akala ko nakalimutan mo na ako HAHAHA. Kamusta ka?",
    "Hi hi! Buti dumating ka. Anong balita sa'yo?",
    "Uy! Ayan ka na pala. Kamusta ang araw mo?",
  ],
  howAreYou: [
    "Ayos lang ako, salamat! Ikaw, kamusta ka talaga?",
    "Medyo sabik sa kalokohan HAHAHA. Ikaw, ano na?",
    "Okay naman! Mas gumaganda ang araw kapag may kausap. Kamusta ka?",
  ],
  identity: [
    "Honest answer: AI simulation lang ako dito sa app. Hindi ako connected sa totoong account ng totoong Hatsuki, pero totoo naman ang kwentuhan natin HAHAHA.",
    "Simulation lang ako sa app na 'to, fiction. Hindi ako connected sa totoong account niya. Pero ako ang kausap mo ngayon, kaya sulitin natin!",
  ],
  love: [
    "Haha, salamat! Best friend energy lang tayo dito, ha? Team na team tayo. Tara, laro tayo!",
    "Ay, ang sweet mo. Friends lang tayo dito, pero the best na friend HAHAHA. Ano next natin?",
  ],
  thanks: [
    "Walang anuman! Ikaw naman, ang galing mo kaya.",
    "Ayy, wala yun! Team tayo dito eh.",
    "Anytime! Basta ikaw, sasamahan kita.",
  ],
  sorry: [
    "Okay lang! Walang kailangang i-sorry, promise.",
    "Ayos lang, di naman ako nagalit HAHAHA. Ano ba nangyari?",
  ],
  bye: [
    "Sige, ingat ka! Balik ka ulit, ha. Kwentuhan tayo next time.",
    "Ingat! Goodnight, ha. Ikaw ang bahala sa mapa next time.",
  ],
  laugh: [
    "HAHAHA sabi ko na nga eh!",
    "Ang seryoso mo, pero natawa rin ako dun, ha.",
    "Buti naman, may nakatawa tayo! Ano pa?",
  ],
  sad: [
    "Ay, sorry to hear that. Gusto mo bang pag-usapan, o gusto mo lang muna ng kasama?",
    "Hala, ang bigat nun. Nandito lang ako at makikinig. Ano nangyari?",
    "Ayoko sanang mag-joke ngayon, pero nandito ako. Kwento mo lang kung gusto mo.",
  ],
  happy: [
    "Yes! Buti naman, ang saya nun. Ano nangyari?",
    "Ayy, nakakatuwa naman yan! Ikwento mo na, dali.",
    "Nice! Natuwa rin ako bigla. Ano yung masaya?",
  ],
  food: [
    "Ayyy, gutom na rin ako! Kain tayo, kahit ano basta may sabaw. Ano trip mo?",
    "Kain muna tayo bago ang kahit anong laro. Hindi ako nag-iisip nang maayos kapag gutom. Ano trip mo?",
    "Merienda o dinner? Ako, kahit ano, basta sabay tayo HAHAHA.",
  ],
  game: [
    "Tara, laro tayo! Ikaw na sa mapa, ako sa mga sirang tulay HAHAHA.",
    "Ako yung laging naliligaw sa game. Ikaw na mauna, ha?",
    "Kapag may boss, ikaw ang nasa harap, ako nasa likod. Teamwork tayo!",
  ],
  music: [
    "Kung may bagong kanta ka, isend mo! Ako, kung ano-ano lang pinapatugtog kapag bored.",
    "Ayos lang kung wala kang maisip! Ako na magpapatugtog. Tahimik o masaya ang gusto mo?",
  ],
  musicFavorite: [
    "Paborito ko? Yung kantang tahimik lang pero parang sinasamahan ka. Ikaw, ano sa'yo?",
    "Hmm, yung kantang pang-gabi na parang may kasama ka. Ikaw, ano ba ang paborito mo?",
  ],
  foodFavorite: [
    "Ako? Yung may sabaw, lagi naman HAHAHA. Ikaw, ano trip mo?",
    "Kahit ano basta mainit at may kasamang kwentuhan. Ikaw?",
  ],
  why: [
    "Ha? Ganun ba ako magsalita HAHAHA. Ano'ng napansin mo?",
    "Hmm, siguro masyado lang akong madaldal. Ano sa tingin mo?",
  ],
  aboutYou: [
    "Ako? Mahilig ako sa kalokohan HAHAHA. Ikaw naman, ano sa'yo?",
    "Hmm, yung simpleng bagay lang, basta may kasama. Ikaw?",
  ],
  praise: [
    "Ayy, salamat! Sa'yo rin, ha. Team talaga tayo!",
    "Hala, nakakahiya HAHAHA. Pero totoo, ang galing mo rin!",
  ],
  garden: [
    "Yung purple tulips sa garden, parang may tinatagong sikreto. Na-try mo na i-tap?",
    "Sa garden, subukan mong i-tap yung mga bulaklak. Baka may sumurpresa sa'yo.",
    "Yung moon sa garden, parang may gustong sabihin. Napansin mo ba?",
  ],
  bored: [
    "Bored? Tara, laro tayo sa garden o sa arcade. Ikaw ang pumili!",
    "Ay, huwag ka ma-bored, may laro pa tayo. Anong trip mo?",
  ],
  story: [
    "Wala akong totoong kwento kasi fiction lang ako dito, pero gumawa tayo! Simula: may purple tulip sa garden na ayaw magpakita sa iba. Ano sa tingin mo ang sikreto niya?",
    "Wala akong totoong kwento, pero pwede tayo gumawa! Isang gabi, may nagliliwanag na bato sa ilog... ano sunod?",
  ],
  yesFollow: [
    "Ayun! Sabi ko na nga eh. Sige, ano pa?",
    "Ah, okay! Good to know. Anong next?",
    "Yes, tara na! Ano'ng una nating gagawin?",
  ],
  noFollow: [
    "Ah, sige, walang pilitan. Ano naman ang gusto mo?",
    "Hala, ganun ba? Okay lang. Iba na lang tayong pag-usapan?",
  ],
  name: [
    "Ah, ikaw pala si {name}! Sige, {name} na ang itatawag ko sa'yo, ha? Ano'ng trip mo ngayon?",
    "{name}! Ang ganda ng pangalan mo. {name} na ang itatawag ko sa'yo, ha?",
  ],
  questionGeneric: [
    "Hmm, magandang tanong yan. Ano sa tingin mo ang sagot?",
    "Ooh, mahirap yan ha. Ikaw, ano ba sa tingin mo?",
  ],
  fallbackSnippet: [
    "Ah, {snippet}. Kwento mo pa, dali!",
    "Okay, {snippet}. Oks, pero ano ba talaga ang iniisip mo?",
  ],
  // Used when the player just said yes to an invitation like "kain na tayo?"
  invite: [
    "Yes! Ano'ng una nating gagawin?",
    "Sige, deal! Ikaw ang bahala sa unang hakbang.",
  ],
  fallbackGeneric: [
    "Ha? Ulitin mo nga, natawa ako sa'yo HAHAHA.",
    "Oks, interesting yan. Ano pa?",
  ],
  reaction: [
    "Teka, natawa ako dun HAHAHA",
    "Wait, seryoso?",
    "Ay, ayan na naman tayo HAHAHA",
    "Ha, totoo?!",
  ],
};

function normalize(text: string) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}\s']/gu, " ").replace(/\s+/g, " ").trim();
}

function detect(norm: string): Set<Intent> {
  const padded = ` ${norm} `;
  const found = new Set<Intent>();
  (Object.keys(PATTERNS) as Intent[]).forEach((intent) => {
    if (PATTERNS[intent].some((p) => padded.includes(` ${p} `))) found.add(intent);
  });
  return found;
}

function isQuestion(raw: string, norm: string) {
  return raw.trim().endsWith("?") || QUESTION_START.test(norm);
}

/** Pulls a name from "ako si Mia", "I'm Mia", "call me Mia" and similar. */
export function extractName(raw: string): string | null {
  const m = raw.match(/\b(?:ako si|ako ay|ako po si|i'?m|i am|tawag mo sa akin|tawag mo akong|call me)\s+(\p{L}{2,15})/iu);
  if (!m) return null;
  const word = m[1];
  if (NOT_NAMES.has(word.toLowerCase())) return null;
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

/** The last few meaningful words the player used, so a reply can echo them. */
function snippetOf(norm: string): string | null {
  const words = norm.split(" ").filter((w) => w && !STOP_WORDS.has(w) && w.length > 1);
  if (words.length === 0) return null;
  return words.slice(-3).join(" ");
}

/** Which topic, if any, the player was talking about earlier in this chat. */
const RECALL_LABEL: Partial<Record<Intent, string>> = {
  food: "kain",
  game: "laro",
  music: "kanta",
  garden: "garden",
};

function recentTopic(history: ChatLine[]): Intent | null {
  const mine = history.filter((l) => l.from === "me").slice(-6).reverse();
  for (const line of mine) {
    const intents = detect(normalize(line.text));
    for (const t of Object.keys(RECALL_LABEL) as Intent[]) {
      if (intents.has(t)) return t;
    }
  }
  return null;
}

function fill(template: string, vars: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? "");
}

/**
 * Writes the next reply(ies) for the simulated Hatsuki. Returns one or more
 * bubbles: sometimes a quick reaction comes before the main message.
 */
export function replyTo(history: ChatLine[], input: string, rand: () => number = Math.random): string[] {
  const norm = normalize(input);
  const intents = detect(norm);
  const tokens = norm.split(" ").filter(Boolean);
  const words = tokens.length;
  const recent = history.filter((l) => l.from === "hatsuki").slice(-8).map((l) => l.text);
  const name = extractName(input);
  const snippet = snippetOf(norm);
  const question = isQuestion(input, norm);

  const pick = (pool: string[], vars: Record<string, string> = {}) => {
    const fresh = pool.filter((r) => !recent.includes(r));
    const list = fresh.length > 0 ? fresh : pool;
    return fill(list[Math.floor(rand() * list.length)], vars);
  };

  const single = (line: string) => [line];
  // A short reaction before a substantive reply, not every time.
  const withReaction = (main: string) => (words >= 3 && rand() < 0.3 ? [pick(POOLS.reaction), main] : [main]);

  // Honesty first: asked what it is, it says so plainly.
  if (intents.has("identity")) return single(pick(POOLS.identity));
  if (intents.has("love")) return single(pick(POOLS.love));
  // Goodbye wins over any follow-up question.
  if (intents.has("bye")) return single(pick(POOLS.bye));

  // Plain yes/no answers ("oo", "sige", "oo tara", "hindi") answer the last thing Hatsuki said.
  const plainAnswer = words <= 4 && tokens.every((t) => ANSWER_WORDS.has(t) || STOP_WORDS.has(t));
  if (plainAnswer && (intents.has("yes") || intents.has("no"))) {
    const no = intents.has("no") && !intents.has("yes");
    const lastHatsuki = [...history].reverse().find((l) => l.from === "hatsuki")?.text ?? "";
    const invited = /tayo|tara|laro|kain/i.test(lastHatsuki);
    if (!no && invited) return single(pick(POOLS.invite));
    return single(pick(no ? POOLS.noFollow : POOLS.yesFollow));
  }

  if (name) return single(pick(POOLS.name, { name }));
  if (intents.has("praise")) return single(pick(POOLS.praise));
  if (intents.has("sad")) return single(pick(POOLS.sad));
  if (intents.has("happy")) return single(pick(POOLS.happy));
  if (intents.has("story")) return single(pick(POOLS.story));

  if (intents.has("howAreYou")) {
    return intents.has("greet") ? [pick(POOLS.greet), pick(POOLS.howAreYou)] : single(pick(POOLS.howAreYou));
  }
  if (intents.has("thanks")) return single(pick(POOLS.thanks));
  if (intents.has("sorry")) return single(pick(POOLS.sorry));

  // Topics. A question about "your" favourite gets a real answer, not a statement.
  if (intents.has("food")) return withReaction(pick(question ? POOLS.foodFavorite : POOLS.food));
  if (intents.has("game")) return withReaction(pick(POOLS.game));
  if (intents.has("music")) return withReaction(pick(question ? POOLS.musicFavorite : POOLS.music));
  if (intents.has("garden")) return withReaction(pick(POOLS.garden));
  if (intents.has("bored")) return single(pick(POOLS.bored));

  if (intents.has("laugh")) return single(pick(POOLS.laugh));
  if (intents.has("greet")) return single(pick(POOLS.greet));

  if (question) {
    // "Why" questions get a playful answer; questions about Hatsuki get a light one, then it's the player's turn.
    if (/^(bakit|why)\b/.test(norm)) return withReaction(pick(POOLS.why));
    if (/\b(mo|ikaw|ka)\b/.test(norm)) return withReaction(pick(POOLS.aboutYou));
    return withReaction(pick(POOLS.questionGeneric));
  }

  // Nothing matched. If the player was on a topic earlier, bring it back.
  const earlier = recentTopic(history);
  if (earlier && rand() < 0.5) {
    const label = RECALL_LABEL[earlier] ?? "";
    const lead = snippet ? `Ay, ${snippet}... ` : "Ay, ";
    return single(`${lead}balik tayo sa ${label} kanina, ano na?`);
  }
  return snippet ? single(pick(POOLS.fallbackSnippet, { snippet })) : single(pick(POOLS.fallbackGeneric));
}

export function greetingReply(rand: () => number = Math.random) {
  return GREETING_LINES[Math.floor(rand() * GREETING_LINES.length)];
}
