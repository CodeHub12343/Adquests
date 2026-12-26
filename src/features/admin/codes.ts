import { api } from '@/lib/api';

/** Asks for a staff code. In a test copy it comes straight back, because no messages go out. */
export const askForCode = (email: string) => api<{ wait: number; shown?: string }>('POST', '/api/admin/code', { email });

export const testCode = (code: string) => `This is a test copy, so nothing is sent. Your code is ${code}.`;
