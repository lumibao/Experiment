/**
 * Little Bird: a text timeline with fictional accounts. Posts are short, generic lines. Nothing here
 * claims a real event. Accounts other than you are fictional, and nothing is posted anywhere.
 */

export interface BirdAuthor {
  id: string;
  name: string;
  handle: string;
}

export const BIRD_AUTHORS: Record<string, BirdAuthor> = {
  mika: { id: "mika", name: "Mika", handle: "@mika" },
  ben: { id: "ben", name: "Ben", handle: "@ben" },
  lani: { id: "lani", name: "Lani", handle: "@lani" },
  you: { id: "you", name: "You", handle: "@you" },
};

export interface BirdPost {
  id: string;
  author: string;
  hoursAgo: number;
  text: string;
  /** Like and repost counts before anyone on this phone acted. */
  likes: number;
  reposts: number;
}

const LINES: Array<[string, string]> = [
  ["mika", "Printer jammed again. I think it's personal now."],
  ["ben", "Group project done two hours before the deadline. Miracles exist."],
  ["lani", "Rain plus a good playlist equals a productive afternoon, apparently."],
  ["mika", "Found a stray sticker in my wallet. It has been there since forever."],
  ["ben", "Tried a new cafe. The bread was better than my decisions."],
  ["lani", "Plants are slow, but they never leave you on read."],
  ["mika", "Some days the to-do list wins. Some days I just sit by the window."],
  ["ben", "Reminder: drinking water counts as productivity."],
  ["lani", "Learned a new recipe. It is mostly confidence and a little salt."],
  ["mika", "The jeepney was so full I learned three strangers' life stories."],
  ["ben", "Night walks have the best silence."],
  ["lani", "Sorted my notes by color. Feels like progress."],
  ["mika", "Lost a battle with a loaf of bread today. The bread won."],
  ["ben", "Some songs sound like rain even on a sunny day."],
  ["lani", "Note to self: you don't have to finish everything tonight."],
  ["mika", "Ordered the wrong soup and it was still the best thing I ate today."],
  ["ben", "A small win: the umbrella survived the storm."],
  ["lani", "Learning to say 'later' without feeling guilty."],
  ["mika", "The pen I like finally ran out. A sad little ending."],
  ["ben", "Took the long way home. The sky did all the work."],
  ["lani", "Small routines are underrated. Coffee, window, quiet."],
  ["mika", "Asked for extra rice and got a free smile. Good trade."],
  ["ben", "Noticed the moon before the traffic. Good start."],
  ["lani", "Some things are better unplanned. Surprise me, world."],
  ["mika", "Exams ate my personality. Send snacks."],
  ["ben", "Two-minute library nap. The textbook mark on my face lasted an hour."],
  ["lani", "Cleaned out a drawer and found a notebook full of doodles. Keeping it."],
  ["mika", "Little reminder: rest is not the same as quitting."],
  ["ben", "Playing old games again. Nostalgia costs zero pixels."],
  ["lani", "Tomorrow is a blank page. Finally, something I like about blank pages."],
];

/** Thirty seeded posts, newest first. */
export const BIRD_POSTS: BirdPost[] = LINES.map(([author, text], i) => ({
  id: `lb-${String(i + 1).padStart(2, "0")}`,
  author,
  hoursAgo: 1 + i * 3,
  text,
  likes: 6 + ((i * 11) % 37),
  reposts: 1 + ((i * 5) % 9),
}));

export const BIRD_MAX_POST = 280;
