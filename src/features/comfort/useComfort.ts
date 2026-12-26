import { isObject } from '@/lib/isObject';
import { savedState } from '@/lib/savedState';

export const languages = { en: 'English', es: 'Español', fr: 'Français', pt: 'Português' } as const;
export type Language = keyof typeof languages;

export type Comfort = {
  /** Saved now. The app's own words stay in English until they're translated. */
  language: Language;
  captions: boolean;
  bigText: boolean;
  contrast: boolean;
  calm: boolean;
  readAloud: boolean;
  /** Ask AI says its answers out loud. Its own speaker button turns this off. */
  answersAloud: boolean;
};

const initial: Comfort = { language: 'en', captions: true, bigText: false, contrast: false, calm: false, readAloud: false, answersAloud: true };

const comfort = savedState<Comfort>({
  key: 'paymenow.comfort.v1',
  area: 'local',
  initial,
  parse: (saved) => (isObject(saved) && typeof saved.language === 'string' && saved.language in languages ? { ...initial, ...saved } : null),
});

export const useComfort = comfort.use;
export const setComfort = (change: Partial<Comfort>) => comfort.update((c) => ({ ...c, ...change }));
