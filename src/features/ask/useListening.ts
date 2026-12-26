import { useCallback, useEffect, useRef, useState } from 'react';

/** The parts of the browser's speech service this uses. TypeScript doesn't describe it yet. */
type Recognition = EventTarget & {
  lang: string;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { results: SpeechRecognitionResultList }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

const service = () => {
  const w = window as unknown as Record<string, (new () => Recognition) | undefined>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

/** Why listening stopped without hearing anything. */
export type Trouble = 'unsupported' | 'blocked' | 'nothing' | 'failed';

export const troubleWords: Record<Trouble, string> = {
  unsupported: 'This browser can’t listen. Type it instead, or tap one below.',
  blocked: 'I can’t hear you. Allow the microphone, or type it instead.',
  nothing: 'I didn’t catch that. Try again, or type it instead.',
  failed: 'Listening isn’t working right now. Type it instead.',
};

/**
 * Turns speech into words with the browser's own service. Chrome sends the sound to Google to do this,
 * so nothing listens until someone taps the microphone, and it stops after one sentence.
 */
export function useListening(onHeard: (words: string) => void) {
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const live = useRef<Recognition | null>(null);

  const stop = useCallback(() => live.current?.stop(), []);
  const forget = useCallback(() => setTrouble(null), []);

  const start = () => {
    const Service = service();
    if (!Service) return setTrouble('unsupported');
    window.speechSynthesis?.cancel();
    const recognition = new Service();
    let words = '';
    let problem: Trouble | null = null;
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    recognition.onresult = ({ results }) => {
      words = Array.from(results, (r) => r[0]?.transcript ?? '').join(' ').trim();
      setHeard(words);
    };
    recognition.onerror = ({ error }) => {
      problem = { 'not-allowed': 'blocked', 'service-not-allowed': 'blocked', 'audio-capture': 'blocked', 'no-speech': 'nothing' }[error] as Trouble | undefined ?? 'failed';
    };
    recognition.onend = () => {
      live.current = null;
      setListening(false);
      setHeard('');
      if (words) onHeard(words);
      else if (problem) setTrouble(problem);
    };
    live.current = recognition;
    setTrouble(null);
    setHeard('');
    setListening(true);
    try {
      recognition.start();
    } catch {
      live.current = null;
      setListening(false);
      setTrouble('failed');
    }
  };

  // Leaving the screen must never leave a microphone on.
  useEffect(
    () => () => {
      if (!live.current) return;
      live.current.onend = null;
      live.current.abort();
    },
    [],
  );

  return { listening, heard, trouble, start, stop, forget };
}
