import { useEffect, useRef } from 'react';
import styled from 'styled-components';
import type { Ad } from '@/data/ads';
import { color } from '@/theme';
import type { SessionEvent } from './session';

const Fills = styled.div`
  position: absolute;
  inset: 0;
  background: ${color.deep};

  video, img { display: block; width: 100%; height: 100%; object-fit: contain; }
`;

type Props = {
  ad: Ad;
  playing: boolean;
  /** Goes up each time it should start again from the beginning. */
  run: number;
  /** Seconds in, for someone who left halfway. */
  from: number;
  send: (event: SessionEvent) => void;
};

/** A business's own video or picture. How much of it counts as watched is decided by our server, not here. */
export function Film({ ad, playing, run, from, send }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const { file, video: moves, length } = ad.real!;

  useEffect(() => {
    if (run && video.current) video.current.currentTime = 0;
  }, [run]);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (!playing) return v.pause();
    // Some phones won't start sound by themselves. The play button does it instead.
    v.play().catch((e: Error) => e.name === 'NotAllowedError' && send({ type: 'pause' }));
  }, [playing, run, send]);

  const broken = () => send({ type: 'blocked', why: 'That ad won’t play right now. Check your connection.', again: true });

  if (!moves)
    return (
      <Fills>
        {/* eslint-disable-next-line @next/next/no-img-element -- it's private, so the picture service can't fetch it */}
        <img src={file} alt={ad.alt} onError={broken} />
      </Fills>
    );
  return (
    <Fills>
      <video
        ref={video}
        src={file}
        aria-label={ad.alt}
        preload="auto"
        playsInline
        disablePictureInPicture
        disableRemotePlayback
        onLoadedMetadata={(e) => {
          if (from > 0 && !run) e.currentTarget.currentTime = from;
        }}
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          // Some recorders leave the length out of the file, so ours is the one to go by.
          const share = v.currentTime / (Number.isFinite(v.duration) ? v.duration : length);
          if (!v.paused && !v.ended) send({ type: 'at', share: Math.min(0.999, share) });
        }}
        onEnded={() => send({ type: 'at', share: 1 })}
        onError={broken}
      />
    </Fills>
  );
}
