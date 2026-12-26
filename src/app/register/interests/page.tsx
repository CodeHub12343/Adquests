import type { Metadata } from 'next';
import { SignUpLikes } from '@/features/interests/LikesScreen';

export const metadata: Metadata = { title: 'What you like' };

export default function Page() {
  return <SignUpLikes />;
}
