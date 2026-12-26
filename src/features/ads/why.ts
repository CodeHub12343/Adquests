import type { Ad } from '@/data/ads';
import { interestById } from '@/data/interests';
import type { Member } from '@/features/account/useMember';

/** Why this person is seeing this ad, based only on what they really told us. */
export function whyThisAd(ad: Ad, member: Pick<Member, 'interests' | 'rank'>) {
  const topic = interestById(ad.topic).name.toLowerCase();
  const interest = member.interests.find((i) => i.id === ad.topic);
  const chosen = interest !== undefined && interest.often > 0;
  // A business said who it wants, and this person fits. That's the whole reason, so that's what we say.
  if (ad.real) {
    const reason = ad.real.liked ? `You told me you like ${topic}` : `${ad.buyer} is asking all kinds of people`;
    return { short: `${reason}.`, long: `${reason}. They asked for this group: ${ad.real.wants.charAt(0).toLowerCase()}${ad.real.wants.slice(1)}. They don’t know it’s you.` };
  }
  return {
    short: chosen ? `You told me you like ${topic}.` : `It’s a guess. You haven’t picked ${topic}.`,
    long: `${chosen ? `You told me you like ${topic}` : `This one’s a guess, as you haven’t picked ${topic}`}. You’re ${member.rank} rank, and ${ad.buyer} wants people in your country.`,
  };
}
