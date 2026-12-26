import type { Metadata } from 'next';
import { ResetPage } from '@/features/site/PasswordPages';

export const metadata: Metadata = { title: 'Set a new password', robots: { index: false }, referrer: 'no-referrer' };

export default ResetPage;
