'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type PointerEvent } from 'react';
import styled from 'styled-components';
import { Button } from '@/components/Button';
import { Frame } from '@/components/Frame';
import { Pills } from '@/components/Pills';
import { Redirect } from '@/components/Redirect';
import { Scene } from '@/components/Scene';
import { Title } from '@/components/Title';
import { useStanding } from '@/features/account/money';
import { passIdCheck, useMember } from '@/features/account/useMember';
import { paths } from '@/features/wallet/paths';
import { prefersReducedMotion } from '@/lib/reducedMotion';
import { color, fit, rem } from '@/theme';
import { FaceRing, spokes } from './FaceRing';
import { IdCard } from './IdCard';
import { useRequest } from './useRequest';

const documents = ['Passport', 'Driver’s license', 'State ID'] as const;
type Document = (typeof documents)[number];

type Stage = 'card' | 'scan' | 'face' | 'look' | 'done';

const words: Record<Stage, { title: readonly [string, string]; text: string; button: string }> = {
  card: { title: ['Show me', 'your ID'], text: 'We check this once, before your first withdrawal. Brands never see it.', button: 'Take a photo of it' },
  scan: { title: ['Hold it', 'steady'], text: '', button: 'Reading it' },
  face: { title: ['Now show me', 'your face'], text: 'A quick look to match you with your ID.', button: 'Open the camera' },
  look: { title: ['Look left,', 'then right'], text: 'Slowly. The ring fills as you turn.', button: 'Keep turning' },
  done: { title: ['It’s really', 'you!'], text: 'That’s the only time we’ll ask. Your money is ready to go.', button: 'Send my money' },
};

const reading: Record<Document, string> = { Passport: 'passport', 'Driver’s license': 'driver’s license', 'State ID': 'state ID' };

const Heading = styled(Title)`
  margin: ${fit(2, 14)} 2px ${fit(14, 44)};

  b { display: block; }
`;

const Kinds = styled(Pills)`
  justify-content: center;
  margin: ${fit(8, 24)} -8px 0;
`;

const Text = styled.p`
  margin: ${fit(12, 26)} 12px ${fit(14, 24)};
  color: ${color.textSoft};
  font-size: ${rem(18)};
  line-height: 1.4;
  text-align: center;
  text-wrap: balance;
`;

const resting = { x: -12, y: 8 };

/** SAMPLE: the camera is acted out. A real payment company checks IDs on its own page, so nobody comes here. */
export function IdentityScreen() {
  const router = useRouter();
  const member = useMember();
  const { ready } = useRequest();
  const { pay, hold } = useStanding();
  /** We asked them to do this, so they may not be taking anything out. */
  const [asked] = useState(hold?.kind === 'id');
  /** Someone checked before now goes straight past. */
  const [checkedBefore] = useState(member.idChecked);
  const [stage, setStage] = useState<Stage>('card');
  const [kind, setKind] = useState<Document>('Driver’s license');
  const [tilt, setTilt] = useState(resting);
  const [seen, setSeen] = useState(0);

  useEffect(() => {
    if (stage !== 'scan') return;
    const timer = setTimeout(() => setStage('face'), 2400);
    return () => clearTimeout(timer);
  }, [stage]);

  useEffect(() => {
    if (stage !== 'look') return;
    const timer = setInterval(() => setSeen((n) => Math.min(spokes, n + 1)), 65);
    return () => clearInterval(timer);
  }, [stage]);

  useEffect(() => {
    if (stage !== 'look' || seen < spokes) return;
    void passIdCheck().then((passed) => {
      setSeen(0);
      setStage(passed ? 'done' : 'face');
    });
  }, [stage, seen]);

  if (!ready && !asked) return <Redirect to={paths.amount} />;
  if (checkedBefore) return <Redirect to={paths.send} />;
  if (pay !== 'here') return <Redirect to={paths.bank} />;

  const { title, text, button } = words[stage];
  const withCard = stage === 'card' || stage === 'scan';
  const busy = stage === 'scan' || stage === 'look';

  const follow = (e: PointerEvent<HTMLDivElement>) => {
    if (stage !== 'card' || prefersReducedMotion()) return;
    const box = e.currentTarget.getBoundingClientRect();
    setTilt({ x: ((e.clientX - box.left) / box.width - 0.5) * 40, y: -((e.clientY - box.top) / box.height - 0.42) * 34 });
  };

  const next = () => {
    if (stage === 'card') setStage('scan');
    if (stage === 'face') setStage('look');
    if (stage === 'done') router.push(ready ? paths.send : paths.wallet);
  };

  return (
    <Frame back={ready ? paths.amount : paths.wallet}>
      <Heading $size={38} aria-live="polite">
        {title[0]} <b>{title[1]}</b>
      </Heading>
      <div onPointerMove={follow} onPointerLeave={() => setTilt(resting)} style={{ margin: '0 -22px' }}>
        <Scene width={390} height={262} min={0.72}>
          {withCard ? <IdCard name={member.name} kind={kind} tilt={tilt} scanning={stage === 'scan'} /> : <FaceRing seen={seen} stage={stage} />}
        </Scene>
      </div>
      {withCard && (
        <Kinds $size={15} role="group" aria-label="Which ID">
          {documents.map((d) => (
            <button key={d} type="button" aria-pressed={d === kind} onClick={() => stage === 'card' && setKind(d)}>
              {d}
            </button>
          ))}
        </Kinds>
      )}
      <Text>{stage === 'scan' ? `Reading your ${reading[kind]}.` : text}</Text>
      <Button $tone={busy ? 'waiting' : 'primary'} aria-disabled={busy} onClick={next} style={{ marginTop: 'auto' }}>
        {stage === 'done' && !ready ? 'Back to my wallet' : button}
      </Button>
    </Frame>
  );
}
