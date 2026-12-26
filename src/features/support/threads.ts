export type Message = { from: 'you' | 'support'; name?: string; text: string; at: string };

/** A conversation with our staff. `about` is a receipt, a withdrawal or "score" when it began as a report. */
export type Thread = { id: string; title: string; messages: readonly Message[]; unread: boolean; about?: string };

/** The first few words are the title, the way an email inbox shows them. */
export const titleFor = (text: string) => {
  const words = text.trim().replace(/\s+/g, ' ');
  return words.length <= 34 ? words : `${words.slice(0, 34).replace(/\s\S*$/, '')}…`;
};

/** The words that come with a report from a button. */
export const holdMark = /^(pause|id)-/;
export const reportTitle = (about: string) => (about === 'score' ? 'Please check my score' : holdMark.test(about) ? 'Please look at my account again' : `Something’s wrong with ${about}`);

export const longestMessage = 1000;
/** SAMPLE: the conversation the sample person has already had. */
export const sampleThread = '00000000-0000-4000-8000-0000000000f1';
