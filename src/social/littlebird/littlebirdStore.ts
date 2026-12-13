import { BIRD_POSTS, BIRD_MAX_POST } from "./littlebirdData";

/** Everything done in Little Bird on this phone. Saved locally only. */

export const BIRD_KEY = "pg:littlebird:v1";
export const BIRD_MAX_REPLY = 200;
const SEEDED = new Set(BIRD_POSTS.map((p) => p.id));

export interface BirdMyPost {
  id: string;
  text: string;
  createdAt: number;
}
export interface BirdReply {
  id: string;
  postId: string;
  text: string;
  createdAt: number;
}
export interface BirdDraft {
  id: string;
  text: string;
  updatedAt: number;
}

export interface LittleBirdState {
  version: 1;
  likes: string[];
  reposts: string[];
  bookmarks: string[];
  myPosts: BirdMyPost[];
  replies: BirdReply[];
  drafts: BirdDraft[];
}

export const emptyBird = (): LittleBirdState => ({
  version: 1,
  likes: [],
  reposts: [],
  bookmarks: [],
  myPosts: [],
  replies: [],
  drafts: [],
});

const strList = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const isStr = (v: unknown): v is string => typeof v === "string";

export function loadBird(raw: string | null): LittleBirdState {
  if (!raw) return emptyBird();
  try {
    const p = JSON.parse(raw) as Partial<LittleBirdState>;
    const myPosts = Array.isArray(p.myPosts)
      ? p.myPosts.filter((x): x is BirdMyPost => !!x && isStr(x.id) && isStr(x.text) && typeof x.createdAt === "number").map((x) => ({ ...x, text: x.text.slice(0, BIRD_MAX_POST) }))
      : [];
    const replies = Array.isArray(p.replies)
      ? p.replies.filter((x): x is BirdReply => !!x && isStr(x.id) && isStr(x.postId) && isStr(x.text) && typeof x.createdAt === "number")
      : [];
    const drafts = Array.isArray(p.drafts)
      ? p.drafts.filter((x): x is BirdDraft => !!x && isStr(x.id) && isStr(x.text) && typeof x.updatedAt === "number")
      : [];
    return {
      version: 1,
      likes: strList(p.likes),
      reposts: strList(p.reposts).filter((id) => SEEDED.has(id)),
      bookmarks: strList(p.bookmarks),
      myPosts,
      replies,
      drafts,
    };
  } catch {
    return emptyBird();
  }
}

export function saveBird(state: LittleBirdState): void {
  try {
    localStorage.setItem(BIRD_KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: changes last for this visit.
  }
}

const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

export const toggleLike = (s: LittleBirdState, id: string): LittleBirdState => ({ ...s, likes: toggle(s.likes, id) });
export const toggleBookmark = (s: LittleBirdState, id: string): LittleBirdState => ({ ...s, bookmarks: toggle(s.bookmarks, id) });
/** Reposts apply only to seeded posts; you do not repost your own. */
export const toggleRepost = (s: LittleBirdState, id: string): LittleBirdState => (SEEDED.has(id) ? { ...s, reposts: toggle(s.reposts, id) } : s);

export function publish(s: LittleBirdState, text: string, now: number): LittleBirdState {
  const clean = text.trim().slice(0, BIRD_MAX_POST);
  if (!clean) return s;
  return { ...s, myPosts: [{ id: `me-${now.toString(36)}`, text: clean, createdAt: now }, ...s.myPosts] };
}

export function reply(s: LittleBirdState, postId: string, text: string, now: number): LittleBirdState {
  const clean = text.trim().slice(0, BIRD_MAX_REPLY);
  if (!clean) return s;
  return { ...s, replies: [...s.replies, { id: `rp-${now.toString(36)}`, postId, text: clean, createdAt: now }] };
}

export function saveDraft(s: LittleBirdState, id: string | null, text: string, now: number): LittleBirdState {
  const clean = text.slice(0, BIRD_MAX_POST);
  if (!clean.trim()) return s;
  if (id && s.drafts.some((d) => d.id === id)) {
    return { ...s, drafts: s.drafts.map((d) => (d.id === id ? { ...d, text: clean, updatedAt: now } : d)) };
  }
  return { ...s, drafts: [{ id: `dr-${now.toString(36)}`, text: clean, updatedAt: now }, ...s.drafts] };
}

export const deleteDraft = (s: LittleBirdState, id: string): LittleBirdState => ({ ...s, drafts: s.drafts.filter((d) => d.id !== id) });

/** Publishing a draft turns it into one of your posts and removes it from drafts. */
export function publishDraft(s: LittleBirdState, id: string, now: number): LittleBirdState {
  const d = s.drafts.find((x) => x.id === id);
  if (!d) return s;
  return { ...publish(s, d.text, now), drafts: s.drafts.filter((x) => x.id !== id) };
}

/** Likes plus your like on a seeded post, for display. */
export const likeCount = (s: LittleBirdState, post: { id: string; likes: number }) => post.likes + (s.likes.includes(post.id) ? 1 : 0);
export const repostCount = (s: LittleBirdState, post: { id: string; reposts: number }) => post.reposts + (s.reposts.includes(post.id) ? 1 : 0);
