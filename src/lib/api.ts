export type Answer<T> = { ok: true; data: T } | { ok: false; /** 0 when we never reached the server. */ status: number; message: string; code?: string };

/** Asks our server for something. It never throws, so every screen has to say what happens when it doesn't work. */
export async function api<T = unknown>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, body: object = {}): Promise<Answer<T>> {
  try {
    const res = await fetch(path, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      // Lets a change finish saving when someone closes the page straight after.
      ...(method !== 'GET' && { keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    });
    const data = await res.json();
    if (res.ok) return { ok: true, data: data as T };
    return { ok: false, status: res.status, message: String(data.message), code: data.code };
  } catch {
    return { ok: false, status: 0, message: 'That didn’t go through. Check your connection and try again.' };
  }
}
