import type { Metadata } from 'next';
import { ContactPage } from '@/features/site/ContactPage';

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Write to us and a person will reply.',
};

export default function Page() {
  return <ContactPage />;
}
