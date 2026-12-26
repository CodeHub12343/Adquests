import { api, type Answer } from '@/lib/api';
import { store } from '@/lib/store';
import { nothingYet, type Standing } from './standing';

/** Money and progress as the server last told us. Nothing here is worked out or saved in the browser. */
const standing = store<Standing>(nothingYet);
export const useStanding = standing.use;
export const showStanding = standing.set;

let whose = '';
/** Someone else is on the screen now, so answers meant for the last person are dropped. */
export const moneyOf = (id: string) => (whose = id);

let line: Promise<unknown> = Promise.resolve();

/** Asks the server to do something with money, one at a time, then shows what it says is true now. */
export function money<T = unknown>(method: 'GET' | 'POST', path: string, body?: object): Promise<Answer<T & { standing: Standing }>> {
  const me = whose;
  const turn = line.then(async () => {
    const got = await api<T & { standing: Standing }>(method, path, body);
    if (got.ok && whose === me) standing.set(got.data.standing);
    if (!got.ok && got.status === 401) window.location.assign('/login');
    return got;
  });
  line = turn;
  return turn;
}

export const lookAtMoney = () => money('GET', '/api/wallet');
