import { useEffect } from 'react';
import { useComfort } from './useComfort';

/** Reads lines out if the person asked for that in their comfort settings. */
export const useReadAloud = (text: string) => useSpeech(text, useComfort().readAloud);

/** Speaks a line with the browser's own voice whenever it changes. */
export function useSpeech(text: string, on: boolean) {
  useEffect(() => {
    if (!on || !text || !('speechSynthesis' in window)) return;
    const line = new SpeechSynthesisUtterance(text);
    line.lang = 'en-US';
    window.speechSynthesis.speak(line);
    return () => window.speechSynthesis.cancel();
  }, [on, text]);
}
