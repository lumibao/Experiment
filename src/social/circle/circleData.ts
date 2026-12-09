/**
 * Our Circle sample feed. Every post is an original line written for this app. Nothing here claims
 * a specific real event. Accounts other than the phone owner and their partner are fictional
 * sample people and can be renamed freely. Times are stored as "hours ago" and resolved when the
 * feed loads, so the feed always looks recent.
 */

export type ReactionKind = "heart" | "laugh" | "moon";

export interface CircleAuthor {
  id: string;
  name: string;
  handle: string;
  bio: string;
  color: string;
}

export const CIRCLE_AUTHORS: Record<string, CircleAuthor> = {
  owner: {
    id: "owner",
    name: "Your person",
    handle: "@yourperson",
    bio: "Keeping this little world tidy. Mostly photos and small thoughts.",
    color: "#8C64AE",
  },
  partner: {
    id: "partner",
    name: "You",
    handle: "@you",
    bio: "Here for the sunsets, the bad jokes, and the good food.",
    color: "#C98AA6",
  },
  mika: { id: "mika", name: "Mika", handle: "@mika.writes", bio: "College, coffee, too many tabs open.", color: "#7FB8A8" },
  lani: { id: "lani", name: "Lani", handle: "@lani.draws", bio: "Sketches in the margins of every notebook.", color: "#D9A46B" },
  ben: { id: "ben", name: "Ben", handle: "@ben.library", bio: "Found the quiet floor of the library. Shh.", color: "#7A93C4" },
};

export interface CircleSeedComment {
  author: string;
  text: string;
  hoursAgo: number;
}

export interface CircleSeedPost {
  id: string;
  author: string;
  hoursAgo: number;
  text: string;
  /** Bundled photo file in public/assets/images, if the post has one. */
  photo?: string;
  likes: number;
  comments?: CircleSeedComment[];
}

export const CIRCLE_POSTS: CircleSeedPost[] = [
  { id: "c01", author: "owner", hoursAgo: 2, text: "Found the window seat again and I'm not moving until the sunset is done.", photo: "photo-01.jpg", likes: 24, comments: [{ author: "partner", text: "Save me a seat next time.", hoursAgo: 1.5 }] },
  { id: "c02", author: "partner", hoursAgo: 5, text: "Ordered the wrong soup and somehow it was still the best thing I ate today.", likes: 18 },
  { id: "c03", author: "mika", hoursAgo: 9, text: "Exams are eating my whole personality. Send snacks or pictures of dogs.", likes: 31, comments: [{ author: "lani", text: "Sending a dog. Sorry, it's just a loaf of bread.", hoursAgo: 8 }] },
  { id: "c04", author: "owner", hoursAgo: 14, text: "Some days the ordinary part is the whole point. This was one of them.", photo: "photo-02.jpg", likes: 42 },
  { id: "c05", author: "lani", hoursAgo: 20, text: "Our group chat is 90% memes and 10% actual planning. Balance is hard.", likes: 27 },
  { id: "c06", author: "partner", hoursAgo: 26, text: "Thinking about you in the middle of a boring lecture. Not sorry.", likes: 36, comments: [{ author: "owner", text: "The lecturer is lucky I'm not paying attention either.", hoursAgo: 25 }] },
  { id: "c07", author: "owner", hoursAgo: 31, text: "Tiny thing I'm grateful for: a seat near the electric fan during a hot afternoon.", likes: 15 },
  { id: "c08", author: "ben", hoursAgo: 36, text: "Printer ran out of ink right before the deadline. Life lesson noted.", likes: 22 },
  { id: "c09", author: "owner", hoursAgo: 40, text: "Walked the long way home today. Worth it for the sky alone.", photo: "photo-03.jpg", likes: 38 },
  { id: "c10", author: "partner", hoursAgo: 48, text: "I hope you rest this weekend. You've been running on fumes and you know it.", likes: 47 },
  { id: "c11", author: "mika", hoursAgo: 52, text: "The jeepney was so full I learned three strangers' life stories. Free entertainment.", likes: 19 },
  { id: "c12", author: "owner", hoursAgo: 60, text: "Some nights I miss you more than a caption can hold. So I'm saying it here: I miss you.", likes: 61, comments: [{ author: "partner", text: "I miss you too. Tomorrow, okay?", hoursAgo: 59 }] },
  { id: "c13", author: "lani", hoursAgo: 66, text: "Found this when cleaning my drawer. Keeping it forever.", photo: "photo-04.jpg", likes: 29 },
  { id: "c14", author: "partner", hoursAgo: 72, text: "Proud of you for finishing the thing you kept putting off. Really.", likes: 44 },
  { id: "c15", author: "owner", hoursAgo: 80, text: "Coffee shop playlist plus rain on the roof equals my favorite kind of study session.", likes: 21 },
  { id: "c16", author: "ben", hoursAgo: 88, text: "Group project done two hours before the deadline. Miracles exist, apparently.", likes: 33 },
  { id: "c17", author: "owner", hoursAgo: 96, text: "We never planned this one. The unplanned ones might be the best ones.", photo: "photo-05.webp", likes: 53 },
  { id: "c18", author: "partner", hoursAgo: 104, text: "You don't need a big day to be happy. A small one counts too.", likes: 39 },
  { id: "c19", author: "mika", hoursAgo: 112, text: "Woke up early three days in a row. Now I'm tired in a brand new way.", likes: 16 },
  { id: "c20", author: "owner", hoursAgo: 120, text: "Anniversary season makes me sentimental. Blame February, not me.", likes: 46 },
  { id: "c21", author: "lani", hoursAgo: 128, text: "Rainy afternoon, umbrella that broke twice, still smiling. Growth.", photo: "photo-06.jpg", likes: 26 },
  { id: "c22", author: "partner", hoursAgo: 136, text: "Whenever you laugh at my bad jokes I count it as a win.", likes: 41 },
  { id: "c23", author: "owner", hoursAgo: 150, text: "Small updates matter. I like hearing about your day even when it's boring.", likes: 35 },
  { id: "c24", author: "ben", hoursAgo: 160, text: "Took a nap in the library and woke up with a textbook on my face. Respect the grind.", likes: 28 },
  { id: "c25", author: "owner", hoursAgo: 176, text: "Another sunset I wanted to show you. Next time we see it together.", photo: "photo-07.jpg", likes: 57 },
  { id: "c26", author: "partner", hoursAgo: 190, text: "I still want to choose you on the days that feel ordinary. Maybe especially those.", likes: 62 },
  { id: "c27", author: "mika", hoursAgo: 200, text: "Concert tickets bought. Already nervous about it. No regrets.", likes: 24 },
  { id: "c28", author: "owner", hoursAgo: 216, text: "Good food, bad parking, great company. Pick any two. We got three.", photo: "photo-08.jpg", likes: 49 },
  { id: "c29", author: "lani", hoursAgo: 232, text: "Finally asked the question I'd been saving up. Answer: yes, and I'm proud of me.", likes: 34 },
  { id: "c30", author: "owner", hoursAgo: 250, text: "Still you. Always you.", likes: 88, comments: [{ author: "partner", text: "Always you too.", hoursAgo: 249 }] },
];

export interface CircleSeedNotification {
  id: string;
  hoursAgo: number;
  text: string;
  postId?: string;
}

export const CIRCLE_NOTIFICATIONS: CircleSeedNotification[] = [
  { id: "n01", hoursAgo: 1, text: "Mika liked your photo", postId: "c01" },
  { id: "n02", hoursAgo: 2, text: "You commented on your post", postId: "c01" },
  { id: "n03", hoursAgo: 8, text: "Lani commented on Mika's post", postId: "c03" },
  { id: "n04", hoursAgo: 24, text: "Ben and 4 others liked your post", postId: "c09" },
  { id: "n05", hoursAgo: 58, text: "You have a new comment on your post", postId: "c12" },
  { id: "n06", hoursAgo: 96, text: "Lani liked your photo", postId: "c17" },
  { id: "n07", hoursAgo: 170, text: "Mika shared a post with you", postId: "c25" },
];
