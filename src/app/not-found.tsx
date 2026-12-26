import { MessageScreen } from '@/features/system/MessageScreen';

export default function NotFound() {
  return <MessageScreen title="Nothing out here" text="That page doesn’t exist, or it has moved." link={{ href: '/', label: 'Go to the website' }} />;
}
