import type { Metadata } from 'next';
import { QuestionsPage } from '@/features/site/QuestionsPage';

export const metadata: Metadata = {
  title: 'Questions',
  description: 'Answers for people who earn and for businesses.',
};

export default function Page() {
  return <QuestionsPage />;
}
