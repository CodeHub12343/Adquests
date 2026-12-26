import { describe, expect, it } from 'vitest';
import { contactProblem } from '@/features/account/contact';
import { passwordProblem } from '@/features/account/password';
import { ageOn, daysIn, emptyDraft, missingBefore, type Draft } from './rules';

const today = new Date(2026, 11, 24);
const full: Draft = {
  email: 'ella@example.com',
  joined: true,
  name: 'Ella',
  birthday: { year: 1988, month: 5, day: 14 },
  country: 'United States',
  region: null,
  interests: ['cars', 'food', 'travel'],
  learn: false,
  messages: false,
};

describe('age', () => {
  it('turns 18 on the birthday, not the day before', () => {
    expect(ageOn({ year: 2008, month: 12, day: 24 }, today)).toBe(18);
    expect(ageOn({ year: 2008, month: 12, day: 25 }, today)).toBe(17);
  });

  it('handles leap-day birthdays', () => {
    const born = { year: 2008, month: 2, day: 29 };
    expect(ageOn(born, new Date(2026, 1, 28))).toBe(17);
    expect(ageOn(born, new Date(2026, 2, 1))).toBe(18);
    expect([daysIn(2008, 2), daysIn(2007, 2), daysIn(2007, 4)]).toEqual([29, 28, 30]);
  });
});

describe('sign-up steps', () => {
  it('lets a finished form reach the end', () => {
    expect(missingBefore('/register/agree', full, today)).toBeUndefined();
  });

  it.each<[string, Partial<Draft>, string]>([
    ['no password yet', { joined: false }, '/register'],
    ['only spaces for a name', { name: '  ' }, '/register/about'],
    ['no birthday', { birthday: null }, '/register/about'],
    ['someone under 18', { birthday: { year: 2010, month: 1, day: 1 } }, '/register/about'],
    ['a closed country', { country: 'Canada' }, '/register/country'],
    ['two interests', { interests: ['cars', 'food'] }, '/register/interests'],
  ])('sends %s back', (_, change, step) => {
    expect(missingBefore('/register/agree', { ...full, ...change }, today)).toBe(step);
  });

  it('starts at the start', () => {
    expect(missingBefore('/register/guide' as never, emptyDraft, today)).toBe('/register');
    expect(missingBefore('/register', emptyDraft, today)).toBeUndefined();
  });

  it('leaves the optional choices off', () => {
    expect([emptyDraft.learn, emptyDraft.messages]).toEqual([false, false]);
  });
});

describe('contact', () => {
  it('spots unfinished numbers and emails', () => {
    expect(contactProblem({ kind: 'phone', value: '555 010' })).toMatch('too short');
    expect(contactProblem({ kind: 'phone', value: '1'.repeat(16) })).toMatch('too long');
    expect(contactProblem({ kind: 'phone', value: '+1 (555) 010-0142' })).toBeNull();
    expect(contactProblem({ kind: 'email', value: 'ella@' })).toMatch('doesn’t look finished');
    expect(contactProblem({ kind: 'email', value: ' ella@example.com ' })).toBeNull();
  });
});

describe('a new password', () => {
  it('needs eight characters, and nothing fancy', () => {
    expect(passwordProblem('short')).toMatch('at least 8');
    expect(passwordProblem('x'.repeat(20) + 'abc'.repeat(50))).toMatch('under 128');
    expect(passwordProblem('green tables sing')).toBeNull();
    expect(passwordProblem('пароль-кошка')).toBeNull();
  });

  it('can’t be one everybody guesses', () => {
    for (const easy of ['password', 'PASSWORD1', 'aaaaaaaaaa', 'abababababab', '1234567890', 'PayMeNow123', 'AdQuests123']) expect(passwordProblem(easy)).toMatch('easy to guess');
  });

  it('can’t be their email', () => {
    expect(passwordProblem('Eleanor.Hart', 'eleanor.hart@example.com')).toMatch('your email');
    expect(passwordProblem('eleanor.hart@example.com', 'eleanor.hart@example.com')).toMatch('your email');
  });
});
