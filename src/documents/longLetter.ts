import { paginate, type DocBlock, type PocketDocument } from "./documents";

/**
 * "To The Person I Keep Choosing": the long anniversary letter. The text is kept exactly as written.
 * Paragraphs are separated by blank lines. The first paragraph is the salutation and the last
 * two lines form the signature.
 */
export const LONG_LETTER_TITLE = "To The Person I Keep Choosing — An Anniversary Letter";
export const LONG_LETTER_SUBTITLE = "February 25, 2024 — A story that is still being written.";

export const LONG_LETTER_BODY = `Happy anniversary, love.

Sometimes I still find myself thinking about how everything started. It's funny how a person can slowly become such a big part of your everyday life. Someone who used to be just another person you talked to eventually becomes the person you look for whenever something happens, the person you want to tell your stories to, and the person you wish you could spend even the smallest amount of time with.

February 25, 2024. That's a date I'll always keep close to my heart. I don't think I fully understood back then how much this relationship would become part of my life. I didn't know all the things we would experience together, all the laughter, the little moments, the misunderstandings, the quiet days, and even the difficult situations that would eventually teach us more about each other.

But here we are.

We've had days when everything felt easy. Days when talking to you was enough to make me smile, even when I was tired. Days when seeing you, even just for a little while, made an ordinary day feel special. And then there were days that weren't as easy. Days when we misunderstood each other, when our feelings became difficult to explain, and when everything around us seemed to demand more energy than we had.

I know we're growing up. College has changed so many things. Our schedules, responsibilities, priorities, and even the amount of time we can spend together. Sometimes we become busy with our own things, and there are moments when we cannot give each other the attention we wish we could.

I won't pretend that it's always easy for me.

There are times when I miss you more than I know how to explain. There are moments when I wish I could just see you, hold your hand, or sit beside you without worrying about the things we still need to accomplish. Sometimes I want to pause everything for a little while, just so we can enjoy being together.

But love, I also want you to know that I don't expect you to be perfect.

You don't have to be happy all the time. You don't have to pretend that everything is okay just because you don't want me to worry. You don't have to hide your tiredness, your frustrations, or your fears from me.

I want to know the real you.

I want to be there during your good days, but I also want to understand you during the days when you don't feel like yourself. I want us to learn how to communicate better, listen to each other, and become more patient when things get difficult.

I know I have things to improve too.

There are moments when I don't express myself properly. Sometimes I let my feelings get ahead of my understanding. Sometimes I fail to explain why something hurts me, and I know that I need to become better at that. I don't want to keep repeating mistakes just because I'm afraid of admitting that I made them.

I want to grow, not only for myself, but also as someone who loves you.

I want to become someone you can talk to without feeling judged. Someone who can listen without immediately becoming defensive. Someone who knows how to apologize sincerely and actually make an effort to change.

And I want the same kind of honesty from you.

Please tell me when something is bothering you. Tell me when you're tired, when you need space, when you're overwhelmed, or when there's something you cannot explain yet. I would rather understand your silence slowly than assume I already know what you're feeling.

I want us to be a team.

Not two people trying to win every argument, but two people trying to understand each other. Two people who can admit when they're wrong, celebrate each other's achievements, and support each other even when life becomes unexpectedly difficult.

I also want you to know how proud I am of you.

I see how much effort you put into the things you do. I know there are days when you question yourself, when you feel pressured, and when you think you're not doing enough. But I hope you never forget that your value is not measured by your grades, achievements, or how productive you are.

You are allowed to rest.

You are allowed to make mistakes.

You are allowed to have days when all you can do is try again tomorrow.

I hope you never feel that you need to earn my affection by accomplishing something. I love having you around even when we're doing nothing special.

And speaking of ordinary moments, I think those are the memories I want to keep the most.

The small conversations. The random jokes. The little updates. The moments when we only have a short amount of time together but somehow manage to make it meaningful. The simple feeling of knowing that somewhere in the middle of a busy day, there's still someone I want to come home to emotionally.

I don't need every moment to be grand.

I don't need expensive gifts or perfect celebrations. I don't need us to have everything figured out already.

I just want us to keep making memories, even if they're made of little things.

I want to experience more places with you. More walks, more food trips, more photographs, more conversations, more laughter, and more moments that we can look back on years from now.

I want to see you achieve the things you've been working hard for. I want to celebrate your little victories. I want to encourage you when something doesn't go according to plan. I want to learn about the person you're becoming, because I know we're both still growing and discovering so many things about ourselves.

And someday, when we look back at this chapter of our lives, I hope we remember that we tried.

We tried to understand each other. We tried to become better. We made mistakes, learned lessons, and still found reasons to keep choosing each other.

I cannot promise you that every day will be easy. I cannot promise that we'll never disagree or that everything will always happen according to our plans.

But I can promise that I want to keep showing up with honesty, patience, and effort.

I want to love you in ways that you can actually feel, not only through words, but through the small things I do every day.

I want you to feel appreciated, respected, heard, and safe enough to be yourself.

Thank you for becoming such a meaningful part of my life. Thank you for the moments you've shared with me, for the happiness you've brought into ordinary days, and for the lessons we've learned along the way.

Thank you for being someone I still want to tell everything to.

And when the future becomes uncertain, I hope we remember that we don't have to figure everything out in one day. We can take things slowly. We can learn as we go. We can keep building something meaningful through the decisions we make every day.

I still want to make a lot of memories with you.

I still want to see more sunsets with you, take more silly photographs, visit places we've never been to, and experience all the little things that we haven't experienced yet.

Most importantly, I still want to choose you.

Not because everything is perfect, not because we never have difficult days, but because I believe that love is also something we build through understanding, patience, honesty, and consistent effort.

So, happy anniversary, my love.

Here's to the days we've already shared, the days we're living right now, and all the days we haven't reached yet.

I hope that wherever life takes us, we never forget how meaningful it is to have someone beside us who is willing to grow, learn, and keep trying.

I love you, love. And I hope this little world I've been building reminds you that there's always a special place for you here.

Still you. Always you.

With all my love,

Your person.`;

/** Builds the letter as a document. Paragraph breaks are kept; the signature is set apart. */
export function buildLongLetter(): PocketDocument {
  const paragraphs = LONG_LETTER_BODY.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const signatureStart = paragraphs.length - 3; // "Still you. Always you." stays in the body
  const blocks: DocBlock[] = paragraphs.map((text, i) => {
    if (i === 0) return { kind: "salutation", text };
    if (i >= signatureStart + 1) return { kind: "signature", text };
    return { kind: "body", text };
  });
  return {
    id: "secret-anniversary-letter",
    secret: true,
    name: "To The Person I Keep Choosing",
    typeLabel: "Anniversary letter",
    letterTitle: LONG_LETTER_TITLE,
    dateLabel: LONG_LETTER_SUBTITLE,
    pages: paginate(blocks),
  };
}
