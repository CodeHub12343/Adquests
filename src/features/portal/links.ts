import type { ArtName } from '@/components/Art';

/** `art` is for the phone menu. */
export const portalLinks = [
  { name: 'Overview', art: 'target', href: '/business/dashboard' },
  { name: 'Campaigns', art: 'mega', href: '/business/campaigns' },
  { name: 'Questions', art: 'lens', href: '/business/questionnaires' },
  { name: 'Audience', art: 'pin', href: '/business/audiences' },
  { name: 'Reports', art: 'rocket', href: '/business/reports' },
  { name: 'Wallet', art: 'gem', href: '/business/wallet' },
  { name: 'Invoices', art: 'stamp', href: '/business/invoices' },
  { name: 'Team', art: 'head', href: '/business/team' },
  { name: 'Settings', art: 'bell', href: '/business/settings' },
] as const satisfies readonly { name: string; art: ArtName; href: string }[];

export const newCampaign = '/business/campaigns/create';
export const campaignPage = (id: string) => `/business/campaigns/${id}`;
/** Steps count from 1. */
export const builderPage = (id: string, step = 1) => `/business/campaigns/${id}/edit?step=${step}`;
