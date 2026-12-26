import { describe, expect, it } from 'vitest';
import { readContact } from '@/features/account/contact';
import { firstTerms } from '@/features/pricing/terms';
import { searchHelp } from '@/features/support/answers';
import { letterProblem } from './letter';
import { businessQuestions, earnerQuestions } from './questions';

describe('joining with one box for a phone number or an email', () => {
  it('tells them apart', () => {
    expect(readContact(' (555) 010-0142 ')).toEqual({ kind: 'phone', value: '(555) 010-0142' });
    expect(readContact('ella@example.com')).toEqual({ kind: 'email', value: 'ella@example.com' });
  });

  it('turns down anything else', () => {
    for (const text of ['', 'ella', '12345', 'ella@example', 'call 5550100142 please', '@']) expect(readContact(text)).toBeNull();
  });
});

describe('writing to us', () => {
  it('asks for the email first, then the message', () => {
    expect(letterProblem({ email: 'nope', message: '' })?.field).toBe('email');
    expect(letterProblem({ email: 'ella@example.com', message: ' a ' })?.field).toBe('message');
    expect(letterProblem({ email: 'ella@example.com', message: 'Hello there' })).toBeNull();
  });
});

describe('the questions page', () => {
  it('finds the examples it suggests', () => {
    expect(searchHelp(earnerQuestions(firstTerms), 'bank').length).toBeGreaterThan(0);
    expect(searchHelp(earnerQuestions(firstTerms), 'wrong answer').length).toBeGreaterThan(0);
  });

  it('never asks the same thing twice', () => {
    const all = [...earnerQuestions(firstTerms), ...businessQuestions(firstTerms)].map((x) => x.q);
    expect(new Set(all).size).toBe(all.length);
  });

  it('gives the right price in its example', () => {
    expect(businessQuestions(firstTerms).find((x) => x.a.includes('$5,'))?.a).toContain('$6.25');
  });
});
