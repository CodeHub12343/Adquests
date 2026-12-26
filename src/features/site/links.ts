export type SiteLink = { name: string; href: string };

/** The menu at the top of every website page. */
export const mainLinks: readonly SiteLink[] = [
  { name: 'How it works', href: '/how-it-works' },
  { name: 'What pays', href: '/earn-money' },
  { name: 'Ranks', href: '/rankings' },
  { name: 'For business', href: '/advertisers' },
  { name: 'Pricing', href: '/pricing' },
];

export const footerLinks: readonly { heading: string; links: readonly SiteLink[] }[] = [
  {
    heading: 'Earn',
    links: [
      { name: 'How it works', href: '/how-it-works' },
      { name: 'What pays', href: '/earn-money' },
      { name: 'Ranks', href: '/rankings' },
      { name: 'Join', href: '/join' },
    ],
  },
  {
    heading: 'Business',
    links: [
      { name: 'Why it works', href: '/advertisers' },
      { name: 'Pricing', href: '/pricing' },
      { name: 'Talk to us', href: '/contact/business' },
    ],
  },
  {
    heading: 'Us',
    links: [
      { name: 'About', href: '/about' },
      { name: 'Questions', href: '/faq' },
      { name: 'Contact', href: '/contact' },
    ],
  },
  {
    heading: 'The rules',
    links: [
      { name: 'Reward rules', href: '/rules#rewards' },
      { name: 'Terms', href: '/rules#terms' },
      { name: 'Privacy', href: '/rules#privacy' },
      { name: 'Advertiser terms', href: '/rules#advertisers' },
    ],
  },
];
