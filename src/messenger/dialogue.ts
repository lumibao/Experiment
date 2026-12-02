/**
 * Offline dialogue for the Hatsuki simulation. Everything here is written in
 * advance and matched with simple keywords, on this device. No external AI
 * service is contacted, and the replies never claim to know what the real
 * Hatsuki is doing.
 */

export const SIMULATION_LABEL = "Hatsuki · AI simulation";

/** Active time (only while the chat is open and visible) before he goes offline. */
export const SESSION_ACTIVE_MS = 4 * 60 * 1000;

export const OFFLINE_MESSAGE = "Ay, may gagawin pa pala ako HAHAHA. Balik ako mamaya, ha!";

export const GREETING_LINES = [
  "Uy, ikaw pala! Kamusta ka?",
  "Hi! Ako 'to, si Hatsuki (simulation version HAHAHA). Anong balita?",
];

interface Topic {
  id: string;
  keywords: string[];
  replies: string[];
}

const TOPICS: Topic[] = [
  {
    id: "greet",
    keywords: ["hi", "hello", "hey", "uy", "kumusta", "kamusta", "good morning", "good evening"],
    replies: [
      "Uy! Nandito lang ako, nag-iisip ng kalokohan HAHAHA. Ikaw?",
      "Ay, hi! Ang sarap kausap, sabihin mo lang kung ano gusto mong pag-usapan.",
    ],
  },
  {
    id: "howareyou",
    keywords: ["how are you", "ok ka ba", "okay ka ba", "anong balita", "ayos ka"],
    replies: [
      "Ayos lang naman! Medyo magulo utak ko today pero okay naman. Ikaw?",
      "Okay lang, medyo inaantok pa nga ako HAHAHA. Ikaw, kumusta?",
    ],
  },
  {
    id: "game",
    keywords: ["game", "laro", "adventure", "arcade", "star", "quest", "level"],
    replies: [
      "Ay, ang galing kung may kasama akong mag-explore! Ako yung laging naliligaw HAHAHA.",
      "Sige, laro tayo! Ikaw ang bahala sa mapa, ha? Ako na sa mga sirang tulay.",
      "Kapag may boss, ikaw na mauna. Ako, nasa likod lang, nagbabantay sa'yo.",
    ],
  },
  {
    id: "food",
    keywords: ["kain", "gutom", "food", "merienda", "lunch", "dinner", "snack", "meryenda"],
    replies: [
      "Ayyy, gutom na naman ako. Kahit anong may sabaw, panalo na yan.",
      "Kain muna tayo bago ang kahit anong laro. Hindi ako nag-iisip nang maayos kapag gutom.",
    ],
  },
  {
    id: "music",
    keywords: ["kanta", "music", "song", "playlist", "tugtog"],
    replies: [
      "Kung may bagong kanta ka, isend mo! Ako, kung ano-ano lang pinapatugtog kapag bored.",
      "Ang sarap makinig ng kanta habang naglalakad sa garden, di ba?",
    ],
  },
  {
    id: "garden",
    keywords: ["garden", "tulip", "bulaklak", "flower", "mystery"],
    replies: [
      "Ang ganda ng purple tulips, di ba? Parang may tinatagong sikreto kapag tinitigan mo nang matagal.",
      "Sa garden, subukan mong i-tap yung mga bulaklak at tignan mo kung ano ang sinasabi nila.",
    ],
  },
  {
    id: "thanks",
    keywords: ["salamat", "thank", "thanks", "ty"],
    replies: ["Walang anuman! Ikaw naman, ang galing mo kaya.", "Anytime! Kaya ko yan HAHAHA."],
  },
  {
    id: "sorry",
    keywords: ["sorry", "pasensya", "patawad"],
    replies: ["Okay lang! Walang kailangang i-sorry dito, promise.", "Ayos lang, di naman ako nagalit HAHAHA."],
  },
  {
    id: "bye",
    keywords: ["bye", "paalam", "goodnight", "good night", "gn", "tulog na"],
    replies: ["Sige, ingat ka! Goodnight, ha.", "Ingat! Balik ka ulit, may kwento pa ako."],
  },
  {
    id: "laugh",
    keywords: ["haha", "lol", "hahaha", "funny", "nakakatawa"],
    replies: ["HAHAHA sabi ko na nga eh!", "Ang seryoso mo, pero natawa ako dun, ha."],
  },
];

const FALLBACK_REPLIES = [
  "Hmm, di ko sure sagot diyan. Kwento mo pa?",
  "Ha? Ulitin mo nga, natawa ako sa'yo HAHAHA.",
  "Oks, pero ano ba talaga iniisip mo?",
  "Ay, interesting yan. Ano pa?",
];

export const QUICK_REPLIES = ["Kamusta ka?", "Kain na tayo?", "Tara, laro tayo", "Kwento ka naman", "Paborito mong kanta?"];

function normalize(text: string) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}\s']/gu, " ").replace(/\s+/g, " ").trim();
}

/** Picks a reply for the player's message. Avoids repeating the previous reply. */
export function replyTo(input: string, lastReply: string | null, rand: () => number = Math.random): string {
  const text = ` ${normalize(input)} `;
  let pool = FALLBACK_REPLIES;
  for (const topic of TOPICS) {
    if (topic.keywords.some((k) => text.includes(` ${k} `))) {
      pool = topic.replies;
      break;
    }
  }
  const options = pool.length > 1 ? pool.filter((r) => r !== lastReply) : pool;
  return options[Math.floor(rand() * options.length)];
}

export function greetingReply(rand: () => number = Math.random) {
  return GREETING_LINES[Math.floor(rand() * GREETING_LINES.length)];
}
