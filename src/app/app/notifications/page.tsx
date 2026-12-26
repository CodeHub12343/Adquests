import type { Metadata } from 'next';
import { NewsScreen } from '@/features/news/NewsScreen';

export const metadata: Metadata = { title: 'Notifications' };

export default function Page() {
  return <NewsScreen />;
}
