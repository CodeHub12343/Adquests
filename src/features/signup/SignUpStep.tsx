'use client';

import { Frame, type FrameProps } from '@/components/Frame';
import { Redirect } from '@/components/Redirect';
import { JoiningClosed } from './JoiningClosed';
import { missingBefore, steps } from './rules';
import { useSignUpRules } from './SignUpRules';
import { Track } from './Track';
import { useDraft } from './useDraft';

type Props = Omit<FrameProps, 'back' | 'top'> & { step: (typeof steps)[number] };

/** The frame every sign-up step shares. Opening a step too early goes to the first one that's unfinished. */
export function SignUpStep({ step, ...frame }: Props) {
  const rules = useSignUpRules();
  const missing = missingBefore(step, useDraft(), new Date(), rules);
  const place = steps.indexOf(step);

  if (!rules.open) return <JoiningClosed />;
  if (missing) return <Redirect to={missing} />;
  return <Frame {...frame} back={steps[place - 1] ?? '/welcome'} top={<Track step={place + 1} of={steps.length} />} />;
}
