/** How the robot holds itself while nothing else is going on. */
export type Mood = 'idle' | 'happy' | 'wave' | 'thumbsUp' | 'listening' | 'thinking' | 'talking' | 'sad' | 'asleep';

/** Something it does once, usually because it was tapped. */
export type Trick = 'hello' | 'jump' | 'giggle' | 'thumbs' | 'dance' | 'pat';

export type Part = 'head' | 'chest' | 'arm' | 'leg' | 'phone';

/** How much of it is in the picture. With 'phone' it's holding one, and watching it. */
export type Framing = 'full' | 'head' | 'phone';

/** What each part does when it's tapped. */
export const reactions: Record<Exclude<Part, 'phone'>, Trick> = { head: 'pat', chest: 'giggle', arm: 'hello', leg: 'jump' };

/** The order it goes through when someone presses it from the keyboard. */
export const keyboardTricks: readonly Trick[] = ['hello', 'jump', 'thumbs', 'dance', 'giggle'];

export const trickSeconds: Record<Trick, number> = { hello: 2.2, jump: 1.25, giggle: 1.5, thumbs: 1.8, dance: 3, pat: 1.5 };

/** Width divided by height. The still pictures use the same shapes, so the live robot lands exactly on top of them. */
export const shapes: Record<Framing, number> = { full: 1, head: 420 / 374, phone: 1.07 };
