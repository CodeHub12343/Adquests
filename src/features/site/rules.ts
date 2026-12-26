/** NEEDED: the full legal text for each part, from a lawyer. These are plain-word summaries of the product plan. */
export const rulesWith = (first: string) => [
  {
    id: 'rewards',
    name: 'Reward rules',
    points: [
      'You see what every step pays before you start. That can’t change once you’ve begun.',
      'Stop when you like. Finished steps are still paid.',
      'Good review or bad review, the pay is the same.',
      `Your first withdrawal opens at ${first}. After that, smaller amounts are fine.`,
      'If we hold a payment back, we tell you why and you can ask a person to look again.',
    ],
    full: '[FULL REWARD RULES FROM YOUR LAWYER]',
  },
  {
    id: 'terms',
    name: 'Terms',
    points: [
      'You need to be 18 or over, and in a country where we’re open.',
      'One account each. No bots, and no answering for someone else.',
      'Joining is free, and so is getting to money you’ve earned.',
      'If we pause your account, a person reviews it and you can appeal.',
      'You can close your account whenever you want.',
    ],
    full: '[FULL TERMS FROM YOUR LAWYER]',
  },
  {
    id: 'privacy',
    name: 'Privacy',
    points: [
      'Brands see totals for a group of people. They don’t see who you are.',
      'We use what you like and what you watch to choose ads. You can see it, change it or wipe it.',
      'We use an AI company to read written answers and requests. It gets the words, never your name or contact details from us.',
      'We ask for ID only when it’s needed, like before your first withdrawal.',
      'A payment company takes card and bank details and checks IDs on its own pages. We keep only the last four digits, and whether the check passed.',
      'We leave a random number in your browser, so we can tell when many accounts use the same one. It’s never used for ads.',
      'You can download what we hold about you, or ask us to delete it.',
      'Some payment records have to be kept by law, even after you leave.',
    ],
    full: '[FULL PRIVACY POLICY FROM YOUR LAWYER]',
  },
  {
    id: 'advertisers',
    name: 'Advertiser terms',
    points: [
      'We check your business and every ad before it runs.',
      'You approve the questions, the right answers and the rewards.',
      'Money for each person is set aside before they start.',
      'You can’t lower a reward for someone who’s already watching.',
      'If a bank takes back a payment you made, your ads stop, and money you’d already spent has to be paid back.',
      'You can’t ask for positive reviews, or pay more for them.',
    ],
    full: '[FULL ADVERTISER TERMS FROM YOUR LAWYER]',
  },
];
