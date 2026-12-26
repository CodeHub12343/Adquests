import type { ArtName } from '@/components/Art';
import type { Cents } from '@/lib/money';

/** SAMPLE: what each side gets when a friend finishes their first ad. */
export const friendBonus: Cents = 200;

export type Friend = { id: string; name: string; art: ArtName };

/** SAMPLE: the people the sample member brought. A bonus in the wallet means they've finished a first ad. */
export const friends: readonly Friend[] = [
  { id: 'leo', name: 'Leo', art: 'moonGreen' },
  { id: 'mina', name: 'Mina', art: 'moonPink' },
  { id: 'kai', name: 'Kai', art: 'moonAmber' },
];
