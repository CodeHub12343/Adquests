import type { Area } from './types';

type AdminPage = { name: string; href: string; /** Who may change things there. Anyone can look. */ area?: Area };

/** The six parts of the admin center and the pages in each. */
export const adminParts = [
  { name: 'Today', pages: [{ name: 'Today', href: '/admin' }, { name: 'Numbers', href: '/admin/reports' }] },
  {
    name: 'People',
    pages: [
      { name: 'People', href: '/admin/users', area: 'people' },
      { name: 'Businesses', href: '/admin/advertisers', area: 'businesses' },
      { name: 'ID checks', href: '/admin/verifications', area: 'people' },
      { name: 'Messages', href: '/admin/support', area: 'people' },
    ],
  },
  { name: 'Ads', pages: [{ name: 'Check ads', href: '/admin/campaign-approvals', area: 'ads' }, { name: 'Answers', href: '/admin/answers', area: 'people' }, { name: 'Running ads', href: '/admin/campaigns', area: 'ads' }] },
  { name: 'Money', pages: [{ name: 'Books', href: '/admin/ledger', area: 'money' }, { name: 'Payouts', href: '/admin/withdrawals', area: 'money' }] },
  { name: 'Safety', pages: [{ name: 'Fraud', href: '/admin/risk', area: 'safety' }, { name: 'Disputes', href: '/admin/disputes', area: 'safety' }, { name: 'Activity log', href: '/admin/audit-logs' }] },
  {
    name: 'Rules',
    pages: [
      { name: 'Ranks', href: '/admin/rankings', area: 'rules' },
      { name: 'Prices', href: '/admin/pricing', area: 'rules' },
      { name: 'AI', href: '/admin/ai', area: 'rules' },
      { name: 'Platform', href: '/admin/settings', area: 'rules' },
    ],
  },
] as const satisfies readonly { name: string; pages: readonly AdminPage[] }[];

export const staffDoor = '/admin/sign-in';
