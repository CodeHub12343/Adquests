export type Contact = { kind: 'phone' | 'email'; value: string };

const digits = (text: string) => text.replace(/\D/g, '');

/** Says what's wrong with a phone number or email, or null when it looks right. */
export function contactProblem({ kind, value }: Contact): string | null {
  if (kind === 'phone') {
    const n = digits(value).length;
    if (n < 10) return 'That number looks too short.';
    return n > 15 ? 'That number looks too long.' : null;
  }
  return /^\S+@\S+\.\S+$/.test(value.trim()) ? null : 'That email doesn’t look finished.';
}

/** Works out whether someone typed an email or a phone number, or null when it's neither. */
export function readContact(text: string): Contact | null {
  const value = text.trim();
  const contact: Contact = { kind: value.includes('@') ? 'email' : 'phone', value };
  if (contact.kind === 'phone' && !/^\+?[\d\s().-]+$/.test(value)) return null;
  return contactProblem(contact) ? null : contact;
}
