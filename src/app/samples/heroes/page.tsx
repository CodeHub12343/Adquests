import type { Metadata } from 'next';
import { Anybody, B612_Mono, Bangers, Big_Shoulders, Bodoni_Moda, Bricolage_Grotesque, Bungee, Dela_Gothic_One, Martian_Mono, Young_Serif } from 'next/font/google';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { HeroChoice } from '@/features/site/heroes/HeroChoice';
import { isDemo } from '@/server/demo';

const poster = Big_Shoulders({ subsets: ['latin'], weight: 'variable', axes: ['opsz'], variable: '--hero-poster' });
const receipt = Martian_Mono({ subsets: ['latin'], weight: 'variable', axes: ['wdth'], variable: '--hero-receipt' });
const stretch = Anybody({ subsets: ['latin'], weight: 'variable', axes: ['wdth'], variable: '--hero-stretch' });
const sentence = Young_Serif({ subsets: ['latin'], weight: '400', variable: '--hero-sentence' });
const feed = Dela_Gothic_One({ subsets: ['latin'], weight: '400', variable: '--hero-feed' });
const magazine = Bodoni_Moda({ subsets: ['latin'], weight: 'variable', style: ['normal', 'italic'], axes: ['opsz'], variable: '--hero-magazine' });
const board = B612_Mono({ subsets: ['latin'], weight: '700', variable: '--hero-board' });
const comic = Bangers({ subsets: ['latin'], weight: '400', variable: '--hero-comic' });
const vending = Bungee({ subsets: ['latin'], weight: '400', variable: '--hero-vending' });
const card = Bricolage_Grotesque({ subsets: ['latin'], weight: 'variable', axes: ['wdth'], variable: '--hero-card' });

export const metadata: Metadata = { title: 'Homepage designs to choose from', robots: { index: false } };

export default async function Page() {
  await connection();
  if (!isDemo()) notFound();
  return (
    <div className={[poster, receipt, stretch, sentence, feed, magazine, board, comic, vending, card].map((f) => f.variable).join(' ')}>
      <HeroChoice />
    </div>
  );
}
