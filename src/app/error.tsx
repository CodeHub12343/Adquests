'use client';

import { useEffect } from 'react';
import { MessageScreen } from '@/features/system/MessageScreen';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return <MessageScreen title="That didn’t load" text="Something went wrong on our side. Rewards you’ve already earned are still in your wallet." onRetry={reset} />;
}
