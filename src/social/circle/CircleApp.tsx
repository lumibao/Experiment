import { useMemo, useState } from "react";
import { ArrowLeft, Bell, Bookmark, Heart, Home, MessageCircle, Moon, Plus, Send, Smile, User, X } from "lucide-react";
import { sound } from "../../sound";
import { BUNDLED_PHOTOS } from "../../gallerySeed";
import { CIRCLE_AUTHORS, type CircleAuthor, type ReactionKind } from "./circleData";
import {
  CURRENT_USER,
  MAX_POST,
  addComment,
  addPost,
  buildFeed,
  buildNotifications,
  findPost,
  loadCircleState,
  markAllRead,
  relativeTime,
  saveCircleState,
  setReaction,
  toggleSaved,
  unreadCount,
  type CircleState,
  type FeedPost,
} from "./circleStore";

interface CircleAppProps {
  onBack: () => void;
}

type Tab = "feed" | "alerts" | "saved" | "profile";

const photoUrl = (file: string) => `${import.meta.env.BASE_URL}assets/images/${file}`;

const REACTIONS: Array<{ kind: ReactionKind; label: string; icon: typeof Heart }> = [
  { kind: "heart", label: "Love", icon: Heart },
  { kind: "laugh", label: "Haha", icon: Smile },
  { kind: "moon", label: "Miss you", icon: Moon },
];

function Avatar({ author, size = 36 }: { author: CircleAuthor; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-full font-pixel text-white"
      style={{ width: size, height: size, background: author.color, fontSize: Math.round(size * 0.36) }}
    >
      {author.name.charAt(0).toUpperCase()}
    </span>
  );
}

/**
 * Our Circle: a warm, card-style feed. Posts, reactions, comments, saves, notifications, profiles
 * and new posts are all kept on this phone.
 */
export function CircleApp({ onBack }: CircleAppProps) {
  const [state, setState] = useState<CircleState>(() => loadCircleState());
  const [tab, setTab] = useState<Tab>("feed");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [composeText, setComposeText] = useState("");
  const [composePhoto, setComposePhoto] = useState<string | undefined>(undefined);
  const now = Date.now();

  const update = (next: CircleState) => {
    setState(next);
    saveCircleState(next);
  };

  const feed = useMemo(() => buildFeed(state, now), [state, now]);
  const notifications = useMemo(() => buildNotifications(state, now), [state, now]);
  const unread = unreadCount(state);

  const react = (postId: string, kind: ReactionKind) => {
    sound.tap();
    update(setReaction(state, postId, kind));
  };

  const save = (postId: string) => {
    sound.tap();
    update(toggleSaved(state, postId));
  };

  const comment = (postId: string) => {
    const text = drafts[postId] ?? "";
    if (!text.trim()) return;
    sound.tap();
    update(addComment(state, postId, text, Date.now()));
    setDrafts((d) => ({ ...d, [postId]: "" }));
  };

  const publish = () => {
    if (!composeText.trim() && !composePhoto) return;
    sound.tap();
    update(addPost(state, composeText, composePhoto, Date.now()));
    setComposeText("");
    setComposePhoto(undefined);
    setComposing(false);
    setTab("feed");
    setDetailId(null);
    setProfileId(null);
  };

  const openPost = (id: string) => {
    setDetailId(id);
    setProfileId(null);
    setTab("feed");
  };

  const openProfile = (authorId: string) => {
    setProfileId(authorId);
    setDetailId(null);
    setTab("profile");
  };

  const onOtherProfile = tab === "profile" && !!profileId && profileId !== CURRENT_USER;
  const goBackInApp = () => {
    if (composing) setComposing(false);
    else if (detailId) setDetailId(null);
    else if (onOtherProfile) {
      setProfileId(null);
      setTab("feed");
    } else onBack();
  };

  const showProfileOf = profileId ?? CURRENT_USER;
  const profileAuthor = CIRCLE_AUTHORS[showProfileOf] ?? CIRCLE_AUTHORS[CURRENT_USER];

  const renderPost = (post: FeedPost, expanded = false) => {
    const showComments = expanded || !!openComments[post.id];
    return (
      <article className="rounded-[20px] border border-[#E8D8CC] bg-[#FFFCF7] p-3 shadow-[0_2px_12px_rgba(120,70,60,0.06)]">
        <header className="flex items-center gap-2.5">
          <button type="button" onClick={() => openProfile(post.author.id)} aria-label={`Open ${post.author.name}'s profile`} className="rounded-full transition active:scale-95">
            <Avatar author={post.author} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-semibold text-[#3A2A2E]">{post.author.name}</p>
            <p className="truncate text-[11px] text-[#9A8178]">{post.author.handle} · {relativeTime(post.createdAt, now)}</p>
          </div>
        </header>
        {post.text && <p className="mt-2.5 whitespace-pre-wrap text-[15px] leading-snug text-[#3A2A2E]">{post.text}</p>}
        {post.photo && (
          <img
            src={photoUrl(post.photo)}
            alt=""
            loading="lazy"
            className="mt-2.5 max-h-[320px] w-full rounded-[14px] object-cover"
          />
        )}
        <div className="mt-2.5 flex items-center gap-1">
          {REACTIONS.map((r) => {
            const on = post.reaction === r.kind;
            const Icon = r.icon;
            return (
              <button
                key={r.kind}
                type="button"
                onClick={() => react(post.id, r.kind)}
                aria-pressed={on}
                aria-label={`${r.label} on ${post.author.name}'s post`}
                className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] transition active:scale-90 ${on ? "bg-[#F4D9E1] text-[#A8415F]" : "text-[#7A6A66] hover:bg-[#F3EAE3]"}`}
              >
                <Icon size={14} fill={on ? "currentColor" : "none"} />
                {on && <span>{r.label}</span>}
              </button>
            );
          })}
          <span className="ml-auto text-[12px] text-[#9A8178]">{post.likes} reactions</span>
        </div>
        <div className="mt-2 flex items-center gap-2 border-t border-[#F0E4DA] pt-2 text-[12px] text-[#7A6A66]">
          <button
            type="button"
            onClick={() => setOpenComments((o) => ({ ...o, [post.id]: !o[post.id] }))}
            disabled={expanded}
            className="flex items-center gap-1 rounded-full px-2 py-1 transition active:scale-95 disabled:opacity-100"
          >
            <MessageCircle size={14} /> {post.comments.length} {post.comments.length === 1 ? "comment" : "comments"}
          </button>
          <button
            type="button"
            onClick={() => save(post.id)}
            aria-pressed={post.saved}
            aria-label={post.saved ? "Remove from saved" : "Save post"}
            className={`ml-auto flex items-center gap-1 rounded-full px-2 py-1 transition active:scale-95 ${post.saved ? "text-[#A8415F]" : ""}`}
          >
            <Bookmark size={14} fill={post.saved ? "currentColor" : "none"} /> {post.saved ? "Saved" : "Save"}
          </button>
          {!expanded && (
            <button type="button" onClick={() => openPost(post.id)} className="rounded-full px-2 py-1 transition active:scale-95">
              Open
            </button>
          )}
        </div>
        {showComments && (
          <div className="mt-2 space-y-2 border-t border-[#F0E4DA] pt-2">
            {post.comments.map((c) => (
              <p key={c.id} className="text-[13px] leading-snug text-[#3A2A2E]">
                <span className="font-semibold">{c.author.name}</span> <span className="text-[#5A4A46]">{c.text}</span>
                <span className="ml-1 text-[11px] text-[#9A8178]">{relativeTime(c.createdAt, now)}</span>
              </p>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                comment(post.id);
              }}
              className="flex items-center gap-2"
            >
              <input
                value={drafts[post.id] ?? ""}
                onChange={(e) => setDrafts((d) => ({ ...d, [post.id]: e.target.value }))}
                maxLength={200}
                placeholder="Write a comment"
                aria-label={`Comment on ${post.author.name}'s post`}
                className="min-w-0 flex-1 rounded-full border border-[#E8D8CC] bg-white px-3 py-1.5 text-[13px] text-[#3A2A2E] outline-none focus:border-[#C98AA6]"
              />
              <button type="submit" aria-label="Send comment" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#A8415F] text-white transition active:scale-90">
                <Send size={13} />
              </button>
            </form>
          </div>
        )}
      </article>
    );
  };

  const header = (
    <header className="flex items-center justify-between px-4 pb-2 pt-3">
      <button type="button" onClick={goBackInApp} aria-label={composing ? "Close new post" : detailId || onOtherProfile ? "Back" : "Back to Home Screen"} className="flex items-center gap-1 rounded-full px-2 py-1 font-vt text-[17px] text-[#7A4A5E] transition active:scale-95">
        {composing ? <X size={17} /> : <ArrowLeft size={17} />} {composing ? "Close" : detailId || onOtherProfile ? "Back" : "Home"}
      </button>
      <h1 className="font-vt text-[22px] text-[#7A4A5E]">Our Circle</h1>
      <button type="button" onClick={() => setComposing(true)} aria-label="New post" className="grid h-9 w-9 place-items-center rounded-full bg-[#A8415F] text-white transition active:scale-90">
        <Plus size={18} />
      </button>
    </header>
  );

  let body: React.ReactNode;
  if (composing) {
    const remaining = MAX_POST - composeText.length;
    body = (
      <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 pb-4">
        <textarea
          value={composeText}
          onChange={(e) => setComposeText(e.target.value.slice(0, MAX_POST))}
          placeholder="What's on your mind?"
          aria-label="Post text"
          rows={5}
          className="resize-none rounded-[18px] border border-[#E8D8CC] bg-white p-3 text-[16px] leading-snug text-[#3A2A2E] outline-none focus:border-[#C98AA6]"
        />
        <p className="text-right text-[12px] text-[#9A8178]">{remaining} left</p>
        <p className="text-[12px] text-[#7A6A66]">Add a photo (optional)</p>
        <div className="grid grid-cols-4 gap-2" role="group" aria-label="Choose a photo">
          {BUNDLED_PHOTOS.map((p) => {
            const selected = composePhoto === p.file;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setComposePhoto(selected ? undefined : p.file)}
                aria-pressed={selected}
                aria-label={`Photo ${p.id}`}
                className={`aspect-square overflow-hidden rounded-[10px] border-2 transition active:scale-95 ${selected ? "border-[#A8415F]" : "border-transparent"}`}
              >
                <img src={photoUrl(p.file)} alt="" loading="lazy" className="h-full w-full object-cover" />
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={publish}
          disabled={!composeText.trim() && !composePhoto}
          className="mt-auto rounded-full bg-[#A8415F] py-2.5 font-vt text-[18px] text-white transition active:scale-[0.98] disabled:opacity-40"
        >
          Share
        </button>
      </div>
    );
  } else if (detailId) {
    const post = findPost(feed, detailId);
    body = post ? (
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {renderPost(post, true)}
      </div>
    ) : (
      <p className="px-6 pt-10 text-center font-vt text-[17px] text-[#7A6A66]">That post is not here anymore.</p>
    );
  } else if (tab === "feed") {
    body = (
      <ul aria-label="Feed" className="no-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-4">
        {feed.map((p) => (
          <li key={p.id}>
            {renderPost(p)}
          </li>
        ))}
      </ul>
    );
  } else if (tab === "alerts") {
    body = (
      <div className="flex min-h-0 flex-1 flex-col px-4">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[13px] text-[#7A6A66]">{unread} new</p>
          <button type="button" onClick={() => update(markAllRead(state))} disabled={unread === 0} className="rounded-full px-3 py-1 text-[12px] text-[#A8415F] transition active:scale-95 disabled:opacity-40">
            Mark all read
          </button>
        </div>
        <ul aria-label="Notifications" className="no-scrollbar min-h-0 flex-1 space-y-2 overflow-y-auto pb-4">
          {notifications.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => {
                  if (!state.readNotifications.includes(n.id)) update({ ...state, readNotifications: [...state.readNotifications, n.id] });
                  if (n.postId) openPost(n.postId);
                }}
                className={`flex w-full items-center gap-3 rounded-[16px] border px-3 py-2.5 text-left transition active:scale-[0.99] ${n.read ? "border-[#EFE3DA] bg-[#FFFCF7]" : "border-[#E8B4CB] bg-[#FBEFF3]"}`}
              >
                <Bell size={15} className="shrink-0 text-[#A8415F]" />
                <span className="min-w-0 flex-1 text-[13px] leading-snug text-[#3A2A2E]">{n.text}</span>
                <span className="shrink-0 text-[11px] text-[#9A8178]">{relativeTime(n.createdAt, now)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  } else if (tab === "saved") {
    const saved = feed.filter((p) => p.saved);
    body = saved.length === 0 ? (
      <p className="px-6 pt-10 text-center font-vt text-[17px] leading-snug text-[#7A6A66]">Nothing saved yet. Tap Save on a post to keep it here.</p>
    ) : (
      <ul aria-label="Saved posts" className="no-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-4">
        {saved.map((p) => (
          <li key={p.id}>
            {renderPost(p)}
          </li>
        ))}
      </ul>
    );
  } else {
    const authorPosts = feed.filter((p) => p.author.id === profileAuthor.id);
    body = (
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <div className="flex flex-col items-center rounded-[22px] border border-[#E8D8CC] bg-[#FFFCF7] p-4 text-center">
          <Avatar author={profileAuthor} size={64} />
          <p className="mt-2 font-vt text-[24px] leading-none text-[#3A2A2E]">{profileAuthor.name}</p>
          <p className="text-[12px] text-[#9A8178]">{profileAuthor.handle}</p>
          <p className="mt-2 text-[13px] leading-snug text-[#5A4A46]">{profileAuthor.bio}</p>
          <p className="mt-2 text-[12px] text-[#7A6A66]">{authorPosts.length} {authorPosts.length === 1 ? "post" : "posts"}</p>
        </div>
        <ul aria-label="Profile posts" className="mt-3 space-y-3">
          {authorPosts.map((p) => (
            <li key={p.id}>
              {renderPost(p)}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const tabs: Array<{ id: Tab; label: string; icon: typeof Home; badge?: number }> = [
    { id: "feed", label: "Feed", icon: Home },
    { id: "alerts", label: "Alerts", icon: Bell, badge: unread },
    { id: "saved", label: "Saved", icon: Bookmark },
    { id: "profile", label: "Profile", icon: User },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#F7EFE6] text-[#3A2A2E]">
      {header}
      {body}
      {!composing && (
        <nav aria-label="Our Circle sections" className="grid grid-cols-4 border-t border-[#E8D8CC] bg-[#FFFCF7] px-2 pb-2 pt-1.5">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = !detailId && tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setDetailId(null);
                  setProfileId(null);
                  if (t.id === "profile") setProfileId(CURRENT_USER);
                  sound.tap();
                }}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center gap-0.5 rounded-xl py-1 text-[11px] transition active:scale-95 ${active ? "text-[#A8415F]" : "text-[#9A8178]"}`}
              >
                <Icon size={18} />
                {t.label}
                {t.badge && t.badge > 0 ? (
                  <span aria-label={`${t.badge} unread`} className="absolute right-3 top-0 grid h-4 min-w-4 place-items-center rounded-full bg-[#A8415F] px-1 text-[10px] text-white">
                    {t.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}

