import { useSyncExternalStore } from 'react';

export type Owner = { id: () => string | null; subscribe: (listener: () => void) => () => void };

type Options<T> = {
  key: string;
  /** `local` stays until it's cleared. `session` goes when the tab closes, for anything private and unfinished. */
  area: 'local' | 'session';
  initial: T;
  /** Whose value this is. Each account in this browser has its own, so nobody sees the last person's. */
  owner?: Owner;
  /** Turns whatever was saved back into a T, or null if it can't be trusted. */
  parse: (saved: unknown) => T | null;
};

/**
 * A value shared by every screen and saved in this browser.
 * It holds what the server doesn't keep yet, so screens only ever use the hooks built on top of it.
 */
export function savedState<T>({ key: name, area, initial, owner, parse }: Options<T>) {
  let value = initial;
  let loadedFrom: string | null = null;
  /** Private browsing can refuse storage. The value then lives until the tab closes. */
  let blocked = false;
  const key = () => (owner ? `${name}:${owner.id() ?? 'nobody'}` : name);
  const listeners = new Set<() => void>();

  const storage = () => (area === 'local' ? window.localStorage : window.sessionStorage);

  function read(): T {
    try {
      const saved = storage().getItem(key());
      return saved === null ? initial : (parse(JSON.parse(saved)) ?? initial);
    } catch {
      return initial;
    }
  }

  function get(): T {
    if (loadedFrom !== key()) {
      value = read();
      loadedFrom = key();
      blocked = false;
    }
    return value;
  }

  function update(change: (latest: T) => T) {
    // Reads again first, so two open tabs can't overwrite each other.
    value = change(blocked && loadedFrom === key() ? get() : read());
    loadedFrom = key();
    try {
      storage().setItem(key(), JSON.stringify(value));
    } catch {
      blocked = true;
    }
    listeners.forEach((tell) => tell());
  }

  function subscribe(listener: () => void) {
    const fromAnotherTab = (e: StorageEvent) => {
      if (e.key !== key() && e.key !== null) return;
      value = read();
      listener();
    };
    listeners.add(listener);
    const stop = owner?.subscribe(listener);
    window.addEventListener('storage', fromAnotherTab);
    return () => {
      listeners.delete(listener);
      stop?.();
      window.removeEventListener('storage', fromAnotherTab);
    };
  }

  return { get, update, subscribe, use: () => useSyncExternalStore(subscribe, get, () => initial) };
}

