import type { Metadata } from 'next';
import { FriendsScreen } from '@/features/friends/FriendsScreen';

export const metadata: Metadata = { title: 'Bring a friend' };

export default function Page() {
  return <FriendsScreen />;
}
