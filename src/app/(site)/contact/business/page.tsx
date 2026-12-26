import type { Metadata } from 'next';
import { ContactPage } from '@/features/site/ContactPage';

export const metadata: Metadata = {
  title: 'Talk to us',
  description: 'Tell us what you’d like to promote and a person will reply.',
};

export default function Page() {
  return <ContactPage start="business" />;
}
