/** Falls back for pages opened without https, where browsers leave out randomUUID. */
export const newId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
