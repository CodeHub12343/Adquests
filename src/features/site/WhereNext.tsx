'use client';

import { useState } from 'react';
import { Button } from '@/components/Button';
import { Hint } from '@/features/account/LineFields';
import { askToConfirm, testLink, type SignedIn } from '@/features/account/signIn';
import { api } from '@/lib/api';
import { Column, Says, Ways } from './entry';

export type Way = { href: string; label: string };

type Props = {
  has: SignedIn;
  onChange: (has: SignedIn) => void;
  text: string;
  ways: Way[];
  /** Someone joining as a business who doesn't have one yet. */
  setUp?: { label: string; go: () => Promise<string | null> };
};

/** Once someone's in: a team that's waiting for an answer comes first, then the ways on. */
export function WhereNext({ has, onChange, text, ways, setUp }: Props) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [link, setLink] = useState<{ shown?: string } | null>(null);
  const asked = has.invites[0];

  const doing = async (work: () => Promise<string | null>) => {
    if (busy) return;
    setBusy(true);
    setProblem((await work()) ?? '');
    setBusy(false);
  };

  const answer = (id: string, accept: boolean) =>
    doing(async () => {
      const said = await api('POST', '/api/advertisers/invites', { id, accept });
      if (!said.ok) return said.message;
      onChange({ ...has, business: has.business || accept, invites: accept ? [] : has.invites.filter((i) => i.id !== id) });
      return null;
    });

  const send = () =>
    doing(async () => {
      const sent = await askToConfirm();
      if (!sent.ok) return sent.message;
      setLink(sent.data);
      return null;
    });

  const waiting = !asked && has.confirmFirst;
  const says = asked
    ? `${asked.business} asked you to join their team.`
    : !waiting
      ? text
      : !link
        ? 'A team has asked for this email. Show us it’s yours and you can join them.'
        : link.shown
          ? testLink
          : 'It’s on its way. Open it in this browser, within 30 minutes.';

  return (
    <Column>
      <Says aria-live="polite">
        {says}
      </Says>
      <Ways>
        {asked ? (
          <>
            <Button onClick={() => void answer(asked.id, true)}>Join the team</Button>
            <Button $tone="glass" onClick={() => void answer(asked.id, false)}>
              No thanks
            </Button>
          </>
        ) : (
          <>
            {waiting && !link && <Button onClick={() => void send()}>Email me a link</Button>}
            {waiting && link?.shown && <Button onClick={() => window.location.assign(link.shown!)}>Open the link</Button>}
            {setUp && (
              <Button $tone={waiting ? 'glass' : 'primary'} onClick={() => void doing(setUp.go)}>
                {setUp.label}
              </Button>
            )}
            {/* Full page loads, so nothing from before signing in is left behind. */}
            {ways.map((w, i) => (
              <Button key={w.href} $tone={i || waiting ? 'glass' : 'primary'} onClick={() => window.location.assign(w.href)}>
                {w.label}
              </Button>
            ))}
          </>
        )}
      </Ways>
      <Hint role="alert" $bad>
        {problem}
      </Hint>
    </Column>
  );
}
