import type { ArtName } from '@/components/Art';
import { color } from '@/theme';

export type Like = { name: string; art: ArtName; fill: string };

export const likes: readonly Like[] = [
  { name: 'Cars', art: 'car', fill: color.sky },
  { name: 'Trainers', art: 'shoe', fill: color.coral },
  { name: 'Music', art: 'phones', fill: color.money },
  { name: 'Drinks', art: 'can', fill: color.shell },
  { name: 'Gadgets', art: 'device', fill: color.coral },
  { name: 'Skincare', art: 'bottle', fill: color.sky },
];

const listed = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' });

/** What the robot has worked out from the cards you kept. */
export function verdict(kept: readonly string[]): string {
  if (!kept.length) return 'Nothing? Fair enough. I’ll keep looking.';
  if (kept.length === likes.length) return 'You like everything! You’re easy to please.';
  return `${listed.format(kept.map((k, i) => (i ? k.toLowerCase() : k)))}. Those are the ads I’d bring you first.`;
}
