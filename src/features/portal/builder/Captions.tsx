import { useRef, useState } from 'react';
import styled from 'styled-components';
import { Icon } from '@/components/Icon';
import { captionAt, inOrder, longestCaption, mostCaptions, readCaptions } from '@/features/business/captions';
import type { Caption } from '@/features/business/types';
import { careful } from '@/features/business/words';
import { narrow } from '@/features/site/size';
import { color, rem } from '@/theme';
import { Act, Input, Soft, Wrap } from '../parts';
import { Name } from './parts';

const Player = styled.div`
  position: relative;
  overflow: hidden;
  border-radius: 24px;
  background: ${color.deep};

  video { display: block; width: 100%; max-height: 380px; }
  p { min-height: 52px; padding: 12px 20px; font-size: ${rem(18)}; font-weight: 700; line-height: 1.3; text-align: center; overflow-wrap: anywhere; }
`;

const Row = styled.li`
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr) 48px;
  gap: 8px;
  align-items: center;
  margin-top: 8px;

  input:first-child { padding: 0 10px; text-align: center; }
  button { display: flex; align-items: center; justify-content: center; height: 48px; border-radius: 24px; color: ${color.textSoft}; }
  button:hover { color: ${color.white}; }
  ${narrow} { grid-template-columns: 76px minmax(0, 1fr) 44px; }
`;

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, '0')}`;
/** "0:07.5" or just "7.5". */
function fromClock(text: string): number | null {
  const found = text.trim().match(/^(?:(\d):)?(\d{1,2}(?:[.,]\d+)?)$/);
  const at = found ? Number(found[1] ?? 0) * 60 + Number(found[2]!.replace(',', '.')) : NaN;
  return at >= 0 && at <= 61 ? Math.round(at * 10) / 10 : null;
}

function Time({ at, set }: { at: number; set: (at: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <Input
      value={typed ?? clock(at)}
      aria-label="When it shows"
      inputMode="decimal"
      maxLength={7}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setTyped(e.target.value)}
      onBlur={() => {
        const next = typed === null ? null : fromClock(typed);
        if (next !== null && next !== at) set(next);
        setTyped(null);
      }}
    />
  );
}

type Props = { src: string; said: readonly Caption[]; checked: boolean; save: (part: { said?: Caption[]; captions: boolean }) => void };

/** Writing the captions while watching the video. Changing a word means they need checking again. */
export function Captions({ src, said, checked, save }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [now, setNow] = useState(0);
  const [problem, setProblem] = useState('');
  const set = (lines: Caption[]) => {
    setProblem('');
    save({ said: lines, captions: false });
  };
  const change = (i: number, part: Partial<Caption>) => set(said.map((l, n) => (n === i ? { ...l, ...part } : l)));

  const add = () => {
    video.current?.pause();
    const at = said.length ? Math.round((video.current?.currentTime ?? 0) * 10) / 10 : 0;
    if (said.some((l) => l.at === at)) return setProblem('There’s already a line at that moment. Play a little further first.');
    set(inOrder([...said, { at, text: '' }]));
  };
  const read = async (file: File | undefined) => {
    if (!file) return;
    const lines = file.size < 200_000 ? readCaptions(await file.text()) : null;
    if (lines) set(lines);
    else setProblem('We couldn’t find any captions in that. Use an SRT or VTT file.');
  };
  const check = () => {
    if (!said.length) return setProblem('Write at least one line first.');
    if (said.some((l) => !l.text.trim())) return setProblem('One of the lines is empty.');
    setProblem('');
    save({ captions: !checked });
  };

  return (
    <section style={{ marginTop: 30 }}>
      <Name as="h2">Captions</Name>
      <Soft>Lots of people watch with the sound off, and some can’t hear it. Write what’s said. If nobody speaks, say what’s on screen.</Soft>
      <Player style={{ marginTop: 14 }}>
        <video ref={video} src={src} controls playsInline preload="metadata" aria-label="Your ad" onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)} />
        <p>{captionAt(said, now)}</p>
      </Player>
      <ol aria-label="Lines">
        {said.map((l, i) => (
          <Row key={i}>
            <Time at={l.at} set={(at) => set(inOrder(said.map((x, n) => (n === i ? { ...x, at } : x))))} />
            <Input value={l.text} aria-label={`Words at ${clock(l.at)}`} placeholder="What’s said" maxLength={longestCaption} onChange={(e) => change(i, { text: e.target.value })} />
            <button type="button" aria-label={`Remove the line at ${clock(l.at)}`} onClick={() => set(said.filter((_, n) => n !== i))}>
              <Icon name="close" size={20} />
            </button>
          </Row>
        ))}
      </ol>
      <Wrap style={{ marginTop: 14 }}>
        {said.length < mostCaptions && (
          <Act $tone="white" onClick={add}>
            {said.length ? 'Add a line here' : 'Write the first line'}
          </Act>
        )}
        <Act onClick={() => picker.current?.click()}>Use a caption file</Act>
        <input
          ref={picker}
          type="file"
          hidden
          accept=".srt,.vtt"
          aria-label="Caption file"
          onChange={(e) => {
            void read(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <Act aria-pressed={checked} onClick={check} style={checked ? { background: color.money, color: color.ink } : undefined}>
          {checked ? 'Captions checked' : 'They’re right'}
        </Act>
      </Wrap>
      <p role="status" style={{ minHeight: '1.5em', marginTop: 8, color: careful, fontWeight: 600 }}>
        {problem}
      </p>
    </section>
  );
}
