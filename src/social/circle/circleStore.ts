import { CIRCLE_AUTHORS, CIRCLE_NOTIFICATIONS, CIRCLE_POSTS, type CircleAuthor, type ReactionKind } from "./circleData";

/** Everything the user does in Our Circle. Seed posts stay in circleData; only changes are saved. */

export const CIRCLE_KEY = "pg:circle:v1";
// The phone belongs to her. Hatsuki is the other account, and only Hatsuki posts pictures of us.
export const CURRENT_USER = "partner";
export const MAX_POST = 280;
export const MAX_COMMENT = 200;

export interface CirclePost {
  id: string;
  author: string;
  createdAt: number;
  text: string;
  photo?: string;
}

export interface CircleComment {
  id: string;
  postId: string;
  author: string;
  text: string;
  createdAt: number;
}

export interface CircleState {
  version: 1;
  reactions: Record<string, ReactionKind>;
  saved: string[];
  comments: CircleComment[];
  myPosts: CirclePost[];
  readNotifications: string[];
}

export const emptyCircleState = (): CircleState => ({
  version: 1,
  reactions: {},
  saved: [],
  comments: [],
  myPosts: [],
  readNotifications: [],
});

const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");

/** Reads saved state. Anything malformed is dropped, so one bad field never blanks the whole app. */
export function loadCircleState(): CircleState {
  try {
    const raw = localStorage.getItem(CIRCLE_KEY);
    if (!raw) return emptyCircleState();
    const p = JSON.parse(raw) as Partial<CircleState>;
    const base = emptyCircleState();
    const reactions: Record<string, ReactionKind> = {};
    if (p.reactions && typeof p.reactions === "object") {
      for (const [k, v] of Object.entries(p.reactions)) {
        if (v === "heart" || v === "laugh" || v === "moon") reactions[k] = v;
      }
    }
    return {
      version: 1,
      reactions,
      saved: isStringArray(p.saved) ? p.saved : base.saved,
      comments: Array.isArray(p.comments)
        ? p.comments.filter((c): c is CircleComment => !!c && typeof c.id === "string" && typeof c.postId === "string" && typeof c.text === "string" && typeof c.author === "string" && typeof c.createdAt === "number")
        : [],
      myPosts: Array.isArray(p.myPosts)
        ? p.myPosts.filter((c): c is CirclePost => !!c && typeof c.id === "string" && typeof c.text === "string" && typeof c.author === "string" && typeof c.createdAt === "number")
        : [],
      readNotifications: isStringArray(p.readNotifications) ? p.readNotifications : [],
    };
  } catch {
    return emptyCircleState();
  }
}

export function saveCircleState(state: CircleState): void {
  try {
    localStorage.setItem(CIRCLE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: changes stay for this visit only.
  }
}

/** Seed post timestamps are relative to "now", so the feed always looks recent. */
export function resolvedSeedTime(hoursAgo: number, now: number): number {
  return now - hoursAgo * 3_600_000;
}

/** Reacting with the same kind again removes the reaction. Pass null to clear it. */
export function setReaction(state: CircleState, postId: string, kind: ReactionKind): CircleState {
  const reactions = { ...state.reactions };
  if (reactions[postId] === kind) delete reactions[postId];
  else reactions[postId] = kind;
  return { ...state, reactions };
}

export function toggleSaved(state: CircleState, postId: string): CircleState {
  const saved = state.saved.includes(postId) ? state.saved.filter((id) => id !== postId) : [postId, ...state.saved];
  return { ...state, saved };
}

export function addComment(state: CircleState, postId: string, text: string, now: number): CircleState {
  const clean = text.trim().slice(0, MAX_COMMENT);
  if (!clean) return state;
  const comment: CircleComment = { id: `cm-${now.toString(36)}-${state.comments.length}`, postId, author: CURRENT_USER, text: clean, createdAt: now };
  return { ...state, comments: [...state.comments, comment] };
}

export function addPost(state: CircleState, text: string, photo: string | undefined, now: number): CircleState {
  const clean = text.trim().slice(0, MAX_POST);
  if (!clean && !photo) return state;
  const post: CirclePost = { id: `my-${now.toString(36)}-${state.myPosts.length}`, author: CURRENT_USER, createdAt: now, text: clean, photo };
  return { ...state, myPosts: [post, ...state.myPosts] };
}

export function markAllRead(state: CircleState): CircleState {
  return { ...state, readNotifications: CIRCLE_NOTIFICATIONS.map((n) => n.id) };
}

export interface FeedPost {
  id: string;
  author: CircleAuthor;
  createdAt: number;
  text: string;
  photo?: string;
  likes: number;
  reaction: ReactionKind | null;
  saved: boolean;
  comments: Array<{ id: string; author: CircleAuthor; text: string; createdAt: number }>;
  mine: boolean;
}

/** Joins seed posts, the user's posts, and their interactions into one feed, newest first. */
export function buildFeed(state: CircleState, now: number): FeedPost[] {
  const seeds: FeedPost[] = CIRCLE_POSTS.map((p) => {
    const reaction = state.reactions[p.id] ?? null;
    const userComments = state.comments.filter((c) => c.postId === p.id);
    const seedComments = (p.comments ?? []).map((c, i) => ({
      id: `${p.id}-s${i}`,
      author: CIRCLE_AUTHORS[c.author],
      text: c.text,
      createdAt: resolvedSeedTime(c.hoursAgo, now),
    }));
    return {
      id: p.id,
      author: CIRCLE_AUTHORS[p.author],
      createdAt: resolvedSeedTime(p.hoursAgo, now),
      text: p.text,
      photo: p.photo,
      likes: p.likes + (reaction ? 1 : 0),
      reaction,
      saved: state.saved.includes(p.id),
      comments: [...seedComments, ...userComments.map((c) => ({ id: c.id, author: CIRCLE_AUTHORS[c.author] ?? CIRCLE_AUTHORS[CURRENT_USER], text: c.text, createdAt: c.createdAt }))],
      mine: false,
    };
  });
  const mine: FeedPost[] = state.myPosts.map((p) => {
    const reaction = state.reactions[p.id] ?? null;
    return {
      id: p.id,
      author: CIRCLE_AUTHORS[p.author] ?? CIRCLE_AUTHORS[CURRENT_USER],
      createdAt: p.createdAt,
      text: p.text,
      photo: p.photo,
      likes: reaction ? 1 : 0,
      reaction,
      saved: state.saved.includes(p.id),
      comments: state.comments.filter((c) => c.postId === p.id).map((c) => ({ id: c.id, author: CIRCLE_AUTHORS[c.author] ?? CIRCLE_AUTHORS[CURRENT_USER], text: c.text, createdAt: c.createdAt })),
      mine: true,
    };
  });
  return [...mine, ...seeds].sort((a, b) => b.createdAt - a.createdAt);
}

export function findPost(feed: FeedPost[], id: string): FeedPost | undefined {
  return feed.find((p) => p.id === id);
}

export interface CircleNotification {
  id: string;
  text: string;
  createdAt: number;
  postId?: string;
  read: boolean;
}

export function buildNotifications(state: CircleState, now: number): CircleNotification[] {
  return CIRCLE_NOTIFICATIONS.map((n) => ({
    id: n.id,
    text: n.text,
    createdAt: resolvedSeedTime(n.hoursAgo, now),
    postId: n.postId,
    read: state.readNotifications.includes(n.id),
  })).sort((a, b) => b.createdAt - a.createdAt);
}

export function unreadCount(state: CircleState): number {
  return CIRCLE_NOTIFICATIONS.filter((n) => !state.readNotifications.includes(n.id)).length;
}

export function relativeTime(ts: number, now: number): string {
  const s = Math.max(0, (now - ts) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}
