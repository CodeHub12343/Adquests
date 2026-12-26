import type { Screen } from './phone';
import { trickSeconds, type Mood, type Trick } from './types';

/** One arm. All angles are in radians, and 0 means hanging straight down. */
export type Arm = {
  /** Out to the side. */
  lift: number;
  /** Forward. */
  swing: number;
  /** Elbow, bending forward. */
  bend: number;
  /** Elbow, bending up and out. */
  raise: number;
  /** Fingers, from 0 open to 1 a fist. */
  curl: number;
  /** Thumb, from 0 out to the side to 1 in line with the arm. */
  thumb: number;
  /** The whole hand turned sideways at the wrist, from 0 to 1. */
  wrist?: number;
};

export type Eyes = 'open' | 'happy' | 'wide' | 'wink' | 'closed' | 'sad';
export type Mouth = 'smile' | 'laugh' | 'flat' | 'oh' | 'sad';

export type Pose = {
  left: Arm;
  right: Arm;
  /** Head: turning, nodding and tilting. */
  turn: number;
  nod: number;
  tilt: number;
  /** Whole body: leaning sideways, crouching, turning and leaving the ground. */
  lean: number;
  crouch: number;
  spin: number;
  height: number;
  eyes: Eyes;
  mouth: Mouth;
};

const down: Arm = { lift: 0.24, swing: 0.06, bend: 0.32, raise: 0, curl: 0.35, thumb: 0 };
const waving: Arm = { lift: 1.15, swing: 0.25, bend: 0, raise: 1.75, curl: 0, thumb: 0 };
const thumbsUp: Arm = { lift: 1.12, swing: 0.3, bend: 0, raise: 1.62, curl: 1, thumb: -0.6, wrist: 1 };
const toEar: Arm = { lift: 1.3, swing: 0.1, bend: 0, raise: 2.35, curl: 0.25, thumb: 0 };
const toChin: Arm = { lift: 0.12, swing: 0.75, bend: 2.0, raise: -0.32, curl: 0.8, thumb: 1 };
const cheering: Arm = { lift: 2.5, swing: 0.1, bend: 0, raise: 0.35, curl: 0, thumb: 0 };

const still = { turn: 0, nod: 0, tilt: 0, lean: 0, crouch: 0, spin: 0, height: 0 };

export function moodPose(mood: Mood, time: number): Pose {
  const base: Pose = { ...still, left: down, right: down, eyes: 'open', mouth: 'smile' };
  switch (mood) {
    case 'happy':
      return { ...base, eyes: 'happy' };
    case 'wave':
      return { ...base, right: { ...waving, raise: waving.raise + Math.sin(time * 5) * 0.24 }, tilt: 0.07, eyes: 'happy' };
    case 'thumbsUp':
      return { ...base, right: thumbsUp, tilt: -0.05, eyes: 'happy' };
    case 'listening':
      return { ...base, right: toEar, tilt: -0.16, turn: 0.14, eyes: 'wide', mouth: 'flat' };
    case 'thinking':
      return { ...base, right: toChin, tilt: 0.12, nod: -0.12, turn: -0.16, mouth: 'flat' };
    case 'talking':
      return { ...base, left: { ...down, bend: 1.1 + Math.sin(time * 3.1) * 0.22, lift: 0.4 }, right: { ...down, bend: 1.1 + Math.sin(time * 2.6 + 1) * 0.22, lift: 0.4 } };
    case 'sad':
      return { ...base, left: { ...down, bend: 0.1 }, right: { ...down, bend: 0.1 }, nod: 0.2, crouch: 0.05, eyes: 'sad', mouth: 'sad' };
    case 'asleep':
      return { ...base, nod: 0.3, tilt: 0.14, crouch: 0.04, eyes: 'closed', mouth: 'flat' };
    default:
      return base;
  }
}

/** The arm that ends behind the phone, holding it up at the robot's side. */
export const holding: Arm = { lift: 0.84, swing: 0, bend: 0, raise: 1.1, curl: 0, thumb: 0 };

/** Holding a phone and doing something on it. Each time it's paid, it shows us the phone with a thumbs up. */
export function phonePose({ kind, wrong, done, parts }: Pick<Screen, 'kind' | 'wrong' | 'done' | 'parts'>, time: number): Pose {
  const base: Pose = { ...still, left: down, right: holding, turn: 0.42, nod: 0.08, tilt: -0.04, eyes: 'open', mouth: 'smile' };
  switch (kind) {
    case 'watch':
      return { ...base, nod: 0.08 + Math.sin(time * 3.4) * 0.025, tilt: -0.04 + Math.sin(time * 1.7) * 0.05, eyes: 'wide' };
    case 'ask':
      if (wrong) return { ...base, nod: 0.18, tilt: -0.14, eyes: 'sad', mouth: 'oh' };
      return { ...base, left: toChin, tilt: 0.12, mouth: 'flat' };
    case 'rate':
      return { ...base, left: { ...down, bend: 1.2, lift: 0.45 }, tilt: 0.06, eyes: 'happy' };
    case 'write':
      return { ...base, left: { ...down, bend: 1.1 + Math.sin(time * 3) * 0.2, lift: 0.4 } };
    case 'paid': {
      const all = done >= parts;
      return { ...base, left: { ...thumbsUp, raise: thumbsUp.raise + Math.sin(time * 5) * 0.05 }, turn: 0.1, nod: 0, tilt: 0.05, crouch: all ? Math.abs(Math.sin(time * 6)) * 0.05 : 0, eyes: 'happy', mouth: all ? 'laugh' : 'smile' };
    }
  }
}

/** Goes from 0 up to 1 and back to 0 over the trick, with a held middle. */
const hold = (at: number) => Math.min(1, at * 6, (1 - at) * 6);

export function trickPose(trick: Trick, seconds: number, from: Pose): Pose {
  const at = Math.min(1, seconds / trickSeconds[trick]);
  const on = Math.max(0, hold(at));
  switch (trick) {
    case 'hello':
      return { ...from, right: { ...waving, raise: waving.raise + Math.sin(seconds * 9) * 0.36 }, tilt: 0.12 * on, lean: -0.05 * on, eyes: 'happy', mouth: 'laugh' };
    case 'jump': {
      // Crouch, leave the ground, land with a give in the knees.
      const flight = Math.min(1, Math.max(0, (at - 0.24) / 0.46));
      const airborne = flight > 0 && flight < 1;
      const crouch = at < 0.24 ? Math.sin((at / 0.24) * Math.PI * 0.62) * 0.2 : flight === 1 ? Math.sin(Math.min(1, (at - 0.7) / 0.3) * Math.PI) * 0.16 : 0;
      return { ...from, left: airborne ? cheering : from.left, right: airborne ? cheering : from.right, crouch, height: 4 * flight * (1 - flight) * 0.42, eyes: 'happy', mouth: 'laugh' };
    }
    case 'giggle': {
      const shake = Math.sin(seconds * 22) * on;
      return { ...from, left: { ...down, swing: 0.5, bend: 1.75, raise: -0.25 }, right: { ...down, swing: 0.5, bend: 1.75, raise: -0.25 }, tilt: shake * 0.05, nod: 0.08 * on, crouch: (0.05 + shake * 0.018) * on, eyes: 'closed', mouth: 'laugh' };
    }
    case 'thumbs':
      return { ...from, left: thumbsUp, right: thumbsUp, nod: Math.sin(seconds * 7) * 0.09 * on, eyes: 'wink', mouth: 'smile' };
    case 'dance': {
      const beat = Math.sin(seconds * 7.4) * on;
      return {
        ...from,
        left: { ...down, lift: 0.9 + beat * 0.55, raise: 0.9 },
        right: { ...down, lift: 0.9 - beat * 0.55, raise: 0.9 },
        lean: beat * 0.13,
        tilt: -beat * 0.14,
        crouch: Math.abs(beat) * 0.09,
        spin: at > 0.55 ? Math.min(1, (at - 0.55) / 0.32) * Math.PI * 2 : 0,
        eyes: 'happy',
        mouth: 'laugh',
      };
    }
    case 'pat':
      return { ...from, nod: 0.14 * on, tilt: Math.sin(seconds * 6) * 0.1 * on, crouch: 0.07 * on, eyes: 'closed', mouth: 'smile' };
  }
}
