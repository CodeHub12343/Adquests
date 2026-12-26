import { isObject } from '@/lib/isObject';

export const topics = [
  { id: 'ads', name: 'Ads for me' },
  { id: 'rewards', name: 'Rewards' },
  { id: 'withdrawals', name: 'Withdrawals' },
  { id: 'security', name: 'Security' },
  { id: 'tips', name: 'News and tips' },
] as const;

export const channels = [
  { id: 'phone', name: 'Phone' },
  { id: 'email', name: 'Email' },
  { id: 'text', name: 'Text' },
] as const;

export type Topic = (typeof topics)[number]['id'];
export type Channel = (typeof channels)[number]['id'];

/** Hours from 0 to 23. */
export type Quiet = { from: number; until: number };

export type Settings = { hear: Record<Topic, readonly Channel[]>; quiet: Quiet };

/** Service messages start on. Anything that's really marketing waits until someone says yes. */
export const settingsFor = (kind: 'new' | 'sample', hearAboutAds: boolean): Settings => ({
  hear: {
    ads: hearAboutAds ? ['phone'] : [],
    rewards: ['phone'],
    withdrawals: ['phone', 'email'],
    security: ['phone', 'email', 'text'],
    tips: kind === 'sample' ? ['email'] : [],
  },
  quiet: { from: 22, until: 8 },
});

/** Security messages can't be turned off, so nobody can get in quietly. */
export function toggle(settings: Settings, topic: Topic, channel: Channel): Settings {
  if (topic === 'security') return settings;
  const on = settings.hear[topic];
  return { ...settings, hear: { ...settings.hear, [topic]: on.includes(channel) ? on.filter((c) => c !== channel) : [...on, channel] } };
}

export const hourName = (h: number) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`;

/** Moves one end of the quiet hours. The two ends can't meet, or it would be unclear whether that's all day or never. */
export function moveQuiet(quiet: Quiet, end: keyof Quiet, hour: number): Quiet {
  const to = ((hour % 24) + 24) % 24;
  return to === quiet[end === 'from' ? 'until' : 'from'] ? quiet : { ...quiet, [end]: to };
}

export const quietLength = ({ from, until }: Quiet) => (until - from + 24) % 24;

const isHour = (h: unknown) => Number.isInteger(h) && (h as number) >= 0 && (h as number) < 24;
const isChannel = (c: unknown): c is Channel => channels.some((k) => k.id === c);

export function isSettings(saved: unknown): saved is Settings {
  if (!isObject(saved) || !isObject(saved.hear) || !isObject(saved.quiet) || !isHour(saved.quiet.from) || !isHour(saved.quiet.until)) return false;
  const { hear } = saved;
  return topics.every((t) => Array.isArray(hear[t.id]) && (hear[t.id] as unknown[]).length <= channels.length && (hear[t.id] as unknown[]).every(isChannel));
}
