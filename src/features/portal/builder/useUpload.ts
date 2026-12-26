import { useEffect, useRef, useState } from 'react';
import { fileProblem, isVideo, lengthFor, usualPay } from '@/features/business/plan';
import type { Plan } from '@/features/business/types';
import { useTerms } from '@/features/pricing/TermsProvider';
import type { Shown } from './Preview';
import { sendFile } from './sendFile';

/** Looks after one upload. It lives with the whole builder, so it carries on while they fill in the other steps. */
export function useUpload(plan: Plan, change: (part: Partial<Plan>) => void) {
  const suggested = useTerms().lengths;
  const [going, setGoing] = useState<{ name: string; share: number } | null>(null);
  const [problem, setProblem] = useState('');
  const [shown, setShown] = useState<Shown>(null);
  const stop = useRef<AbortController | null>(null);
  /** What to do when it's done, with the plan as it is by then. */
  const latest = useRef({ plan, change });
  useEffect(() => void (latest.current = { plan, change }));

  useEffect(() => () => stop.current?.abort(), []);
  // Lets go of the person's own file once it's no longer on show.
  useEffect(() => () => void (shown && URL.revokeObjectURL(shown.url)), [shown]);
  useEffect(() => {
    if (!going) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [going]);

  const cancel = () => {
    stop.current?.abort();
    stop.current = null;
    setGoing(null);
    setShown(null);
  };

  const take = async (file: File | undefined) => {
    if (!file) return;
    const wrong = !file.size ? 'That file’s empty' : fileProblem(file);
    if (wrong) return setProblem(wrong);
    cancel();
    const mine = new AbortController();
    stop.current = mine;
    setProblem('');
    setShown({ url: URL.createObjectURL(file), video: isVideo(file.name) });
    setGoing({ name: file.name, share: 0 });
    const out = await sendFile(file, mine.signal, (share) => setGoing({ name: file.name, share }));
    if (stop.current !== mine || !out) return;
    stop.current = null;
    setGoing(null);
    if ('problem' in out) {
      setShown(null);
      return setProblem(out.problem);
    }
    const { plan: now, change: save } = latest.current;
    const seconds = (out.file.seconds !== undefined && lengthFor(out.file.seconds)) || now.seconds;
    save({ file: out.file, said: [], captions: false, ...(seconds !== now.seconds && { seconds, pay: usualPay(seconds, suggested) }) });
  };

  const remove = () => {
    cancel();
    setProblem('');
    change({ file: null, said: [], captions: false });
  };

  return { going, problem, shown, take, cancel, remove };
}
export type Upload = ReturnType<typeof useUpload>;
