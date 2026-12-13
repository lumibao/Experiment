import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Bookmark, Heart, MessageCircle, PenLine, Repeat2 } from "lucide-react";
import { sound } from "../../sound";
import { BIRD_AUTHORS, BIRD_MAX_POST, BIRD_POSTS, type BirdPost } from "./littlebirdData";
import { BIRD_KEY, BIRD_MAX_REPLY, deleteDraft, likeCount, loadBird, publish, publishDraft, repostCount, reply, saveBird, saveDraft, toggleBookmark, toggleLike, toggleRepost, type LittleBirdState } from "./littlebirdStore";

type Tab = "home" | "bookmarks" | "drafts" | "profile";
const TABS: Array<{ id: Tab; label: string }> = [
  { id: "home", label: "Home" },
  { id: "bookmarks", label: "Bookmarks" },
  { id: "drafts", label: "Drafts" },
  { id: "profile", label: "Profile" },
];

const ago = (h: number) => (h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`);

interface LittleBirdAppProps {
  onBack: () => void;
}

/** Little Bird: a text timeline with replies, reposts, likes, bookmarks, drafts, and a profile. */
export function LittleBirdApp({ onBack }: LittleBirdAppProps) {
  const [state, setState] = useState<LittleBirdState>(() => loadBird(localStorage.getItem(BIRD_KEY)));
  const [tab, setTab] = useState<Tab>("home");
  const [threadId, setThreadId] = useState<string | null>(null);
  const [composing, setComposing] = useState<{ draftId: string | null; text: string } | null>(null);

  const update = (next: LittleBirdState) => {
    setState(next);
    saveBird(next);
  };

  const timeline = useMemo(() => {
    const mine = state.myPosts.map((p) => ({ kind: "mine" as const, id: p.id, text: p.text, createdAt: p.createdAt }));
    const seeded = BIRD_POSTS.map((p) => ({ kind: "seed" as const, id: p.id, post: p }));
    return { mine, seeded };
  }, [state.myPosts]);

  const back = () => {
    if (composing) return setComposing(null);
    if (threadId) return setThreadId(null);
    onBack();
  };

  useEffect(() => {
    if (!composing) return;
    const t = window.setTimeout(() => {
      // Auto-save while typing, so nothing written is lost. The first save remembers its draft id,
      // so "Save draft" later updates that same draft instead of making a second one.
      if (!composing.text.trim()) return;
      const next = saveDraft(state, composing.draftId, composing.text, Date.now());
      const id = composing.draftId ?? next.drafts[0]?.id ?? null;
      update(next);
      if (id !== composing.draftId) setComposing({ ...composing, draftId: id });
    }, 600);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [composing?.text]);

  const threadPost = threadId ? (BIRD_POSTS.find((p) => p.id === threadId) ?? null) : null;
  const threadMine = threadId ? state.myPosts.find((p) => p.id === threadId) ?? null : null;

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-[#F4F8F1] text-[#1F2A1F]">
      <header className="flex items-center justify-between px-4 pb-2 pt-3">
        <button type="button" onClick={back} aria-label={threadId || composing ? "Back" : "Back to Home Screen"} className="flex items-center gap-1 rounded px-1 font-vt text-[17px] text-[#3E7A4F] transition active:scale-95">
          <ArrowLeft size={17} /> {threadId || composing ? "Little Bird" : "Home"}
        </button>
        <h1 className="font-pixel text-[11px] tracking-wide text-[#3E7A4F]">LITTLE BIRD</h1>
        <button type="button" onClick={() => setComposing({ draftId: null, text: "" })} aria-label="New post" className="grid h-9 w-9 place-items-center rounded-full bg-[#3E7A4F] text-white transition active:scale-90">
          <PenLine size={16} />
        </button>
      </header>

      {!threadId && !composing && (
        <nav aria-label="Little Bird sections" className="flex flex-wrap gap-1 px-3 pb-2">
          {TABS.map((t) => (
            <button key={t.id} type="button" onClick={() => { sound.tap(); setTab(t.id); }} aria-pressed={tab === t.id} className={`rounded-full px-3 py-1 font-vt text-[15px] transition active:scale-95 ${tab === t.id ? "bg-[#3E7A4F] text-white" : "bg-white/70 text-[#3E7A4F]"}`}>
              {t.label}
            </button>
          ))}
        </nav>
      )}

      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pb-6">
        {composing && (
          <section aria-label="Compose" className="space-y-2 pt-2">
            <textarea
              value={composing.text}
              onChange={(e) => setComposing({ ...composing, text: e.target.value.slice(0, BIRD_MAX_POST) })}
              aria-label="Post text"
              rows={6}
              placeholder="What's happening?"
              className="w-full resize-none rounded-[14px] border border-[#3E7A4F]/30 bg-white p-3 text-[15px] outline-none"
            />
            <p className="text-right text-[12px] text-[#3E7A4F]">{composing.text.length}/{BIRD_MAX_POST}</p>
            <div className="flex gap-2">
              <button type="button" disabled={!composing.text.trim()} onClick={() => { update(saveDraft(state, composing.draftId, composing.text, Date.now())); setComposing(null); }} className="flex-1 rounded-full border border-[#3E7A4F] py-2 font-vt text-[16px] text-[#3E7A4F] disabled:opacity-40">Save draft</button>
              <button type="button" disabled={!composing.text.trim()} onClick={() => {
                sound.tap();
                const now = Date.now();
                const next = composing.draftId ? publishDraft(saveDraft(state, composing.draftId, composing.text, now), composing.draftId, now) : publish(state, composing.text, now);
                update(next);
                setComposing(null);
                setTab("profile");
              }} className="flex-1 rounded-full bg-[#3E7A4F] py-2 font-vt text-[16px] text-white disabled:opacity-40">Post</button>
            </div>
          </section>
        )}

        {!composing && threadPost && <Thread postId={threadPost.id} author={BIRD_AUTHORS[threadPost.author]} text={threadPost.text} meta={ago(threadPost.hoursAgo)} state={state} onUpdate={update} />}
        {!composing && threadMine && <Thread postId={threadMine.id} author={BIRD_AUTHORS.you} text={threadMine.text} meta="now" state={state} onUpdate={update} />}

        {!composing && !threadId && tab === "home" && (
          <ul aria-label="Timeline" className="space-y-2 pt-2">
            {[...timeline.mine, ...timeline.seeded].map((item) =>
              item.kind === "mine" ? (
                <li key={item.id}><Card author={BIRD_AUTHORS.you} hoursAgo={0} text={item.text} likes={state.likes.includes(item.id) ? 1 : 0} reposts={0} liked={state.likes.includes(item.id)} reposted={false} bookmarked={state.bookmarks.includes(item.id)} replyCount={state.replies.filter((r) => r.postId === item.id).length} onOpen={() => setThreadId(item.id)} onLike={() => update(toggleLike(state, item.id))} onRepost={() => {}} onBookmark={() => update(toggleBookmark(state, item.id))} /></li>
              ) : (
                <li key={item.id}><SeedCard post={item.post} state={state} onOpen={() => setThreadId(item.post.id)} onUpdate={update} /></li>
              )
            )}
          </ul>
        )}

        {!composing && !threadId && tab === "bookmarks" && (
          <ul aria-label="Bookmarks" className="space-y-2 pt-2">
            {BIRD_POSTS.filter((p) => state.bookmarks.includes(p.id)).map((p) => (
              <li key={p.id}><SeedCard post={p} state={state} onOpen={() => setThreadId(p.id)} onUpdate={update} /></li>
            ))}
            {state.bookmarks.length === 0 && <li className="py-6 text-center font-vt text-[15px] text-[#3E7A4F]">Nothing bookmarked yet.</li>}
          </ul>
        )}

        {!composing && !threadId && tab === "drafts" && (
          <ul aria-label="Drafts" className="space-y-2 pt-2">
            {state.drafts.map((d) => (
              <li key={d.id} className="rounded-[14px] border border-[#3E7A4F]/25 bg-white p-3">
                <p className="line-clamp-3 text-[14px] leading-snug">{d.text}</p>
                <div className="mt-2 flex gap-2 font-vt text-[15px]">
                  <button type="button" onClick={() => setComposing({ draftId: d.id, text: d.text })} className="text-[#3E7A4F]">Edit</button>
                  <button type="button" onClick={() => { sound.tap(); update(publishDraft(state, d.id, Date.now())); setTab("profile"); }} className="text-[#3E7A4F]">Post</button>
                  <button type="button" onClick={() => update(deleteDraft(state, d.id))} className="ml-auto text-[#8A4A4A]">Delete</button>
                </div>
              </li>
            ))}
            {state.drafts.length === 0 && <li className="py-6 text-center font-vt text-[15px] text-[#3E7A4F]">No drafts. Saved drafts show up here.</li>}
          </ul>
        )}

        {!composing && !threadId && tab === "profile" && (
          <section aria-label="Profile" className="pt-3">
            <div className="text-center">
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#3E7A4F] font-vt text-[26px] text-white">Y</span>
              <h2 className="mt-2 font-vt text-[22px]">You</h2>
              <p className="text-[12px] text-[#3E7A4F]">@you</p>
              <p className="mt-1 text-[12px]">{state.myPosts.length} posts · {state.bookmarks.length} bookmarks · {state.drafts.length} drafts</p>
            </div>
            <ul aria-label="Profile posts" className="mt-4 space-y-2">
              {state.myPosts.map((p) => (
                <li key={p.id}><Card author={BIRD_AUTHORS.you} hoursAgo={0} text={p.text} likes={state.likes.includes(p.id) ? 1 : 0} reposts={0} liked={state.likes.includes(p.id)} reposted={false} bookmarked={state.bookmarks.includes(p.id)} replyCount={state.replies.filter((r) => r.postId === p.id).length} onOpen={() => setThreadId(p.id)} onLike={() => update(toggleLike(state, p.id))} onRepost={() => {}} onBookmark={() => update(toggleBookmark(state, p.id))} /></li>
              ))}
              {state.myPosts.length === 0 && <li className="py-4 text-center font-vt text-[15px] text-[#3E7A4F]">Your posts show here.</li>}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

function SeedCard({ post, state, onOpen, onUpdate }: { post: BirdPost; state: LittleBirdState; onOpen: () => void; onUpdate: (s: LittleBirdState) => void }) {
  const author = BIRD_AUTHORS[post.author];
  return (
    <Card
      author={author}
      hoursAgo={post.hoursAgo}
      text={post.text}
      likes={likeCount(state, post)}
      reposts={repostCount(state, post)}
      liked={state.likes.includes(post.id)}
      reposted={state.reposts.includes(post.id)}
      bookmarked={state.bookmarks.includes(post.id)}
      replyCount={state.replies.filter((r) => r.postId === post.id).length}
      onOpen={onOpen}
      onLike={() => { sound.tap(); onUpdate(toggleLike(state, post.id)); }}
      onRepost={() => { sound.tap(); onUpdate(toggleRepost(state, post.id)); }}
      onBookmark={() => { sound.tap(); onUpdate(toggleBookmark(state, post.id)); }}
    />
  );
}

function Card(props: { author: { id?: string; name: string; handle: string }; hoursAgo: number; text: string; likes: number; reposts: number; liked: boolean; reposted: boolean; bookmarked: boolean; replyCount: number; onOpen: () => void; onLike: () => void; onRepost: () => void; onBookmark: () => void }) {
  const { author, hoursAgo, text, likes, reposts, liked, reposted, bookmarked, replyCount } = props;
  return (
    <article className="rounded-[14px] border border-[#3E7A4F]/20 bg-white p-3">
      <button type="button" onClick={props.onOpen} className="block w-full text-left">
        <p className="text-[13px]"><span className="font-semibold">{author.name}</span> <span className="text-[#3E7A4F]/80">{author.handle}{hoursAgo ? ` · ${ago(hoursAgo)}` : ""}</span></p>
        <p className="mt-1 text-[15px] leading-snug">{text}</p>
      </button>
      <div className="mt-2 flex items-center gap-4 text-[13px] text-[#3E7A4F]">
        <span className="flex items-center gap-1"><MessageCircle size={14} /> {replyCount}</span>
        <button type="button" onClick={props.onRepost} aria-pressed={reposted} aria-label={`Repost by ${author.name}`} disabled={author.id === "you"} className={`flex items-center gap-1 disabled:opacity-40 ${reposted ? "text-[#2F8A5A]" : ""}`}><Repeat2 size={14} /> {reposts}</button>
        <button type="button" onClick={props.onLike} aria-pressed={liked} aria-label={`Like by ${author.name}`} className={`flex items-center gap-1 ${liked ? "text-[#C0456B]" : ""}`}><Heart size={14} fill={liked ? "currentColor" : "none"} /> {likes}</button>
        <button type="button" onClick={props.onBookmark} aria-pressed={bookmarked} aria-label={bookmarked ? "Remove bookmark" : "Bookmark"} className={`ml-auto ${bookmarked ? "text-[#3E7A4F]" : ""}`}><Bookmark size={14} fill={bookmarked ? "currentColor" : "none"} /></button>
      </div>
    </article>
  );
}

function Thread({ postId, author, text, meta, state, onUpdate }: { postId: string; author: { name: string; handle: string }; text: string; meta: string; state: LittleBirdState; onUpdate: (s: LittleBirdState) => void }) {
  const [draft, setDraft] = useState("");
  const replies = state.replies.filter((r) => r.postId === postId);
  return (
    <section aria-label="Thread" className="space-y-3 pt-2">
      <div className="rounded-[14px] border border-[#3E7A4F]/30 bg-white p-3">
        <p className="text-[13px]"><span className="font-semibold">{author.name}</span> <span className="text-[#3E7A4F]/80">{author.handle} · {meta}</span></p>
        <p className="mt-1 text-[16px] leading-snug">{text}</p>
      </div>
      <ul aria-label="Replies" className="space-y-2">
        {replies.map((r) => (
          <li key={r.id} className="rounded-[12px] bg-[#E6F0E6] px-3 py-2 text-[14px]"><span className="font-semibold">You</span> {r.text}</li>
        ))}
      </ul>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!draft.trim()) return; sound.tap(); onUpdate(reply(state, postId, draft, Date.now())); setDraft(""); }}>
        <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={BIRD_MAX_REPLY} aria-label="Reply" placeholder="Reply" className="min-w-0 flex-1 rounded-full border border-[#3E7A4F]/30 bg-white px-3 py-2 text-[14px] outline-none" />
        <button type="submit" disabled={!draft.trim()} className="rounded-full bg-[#3E7A4F] px-4 font-vt text-[15px] text-white disabled:opacity-40">Reply</button>
      </form>
    </section>
  );
}
