import type { Metadata } from 'next';
import { ConfirmPage } from '@/features/site/PasswordPages';

export const metadata: Metadata = { title: 'Confirm your email', robots: { index: false }, referrer: 'no-referrer' };

export default ConfirmPage;
