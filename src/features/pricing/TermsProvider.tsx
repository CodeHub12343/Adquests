'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { JobId } from '@/features/admin/types';
import { firstTerms, type Terms } from './terms';

type Today = { terms: Terms; /** What the AI isn't doing, because staff switched it off or there's no AI. */ aiOff: readonly JobId[] };
const Current = createContext<Today>({ terms: firstTerms, aiOff: [] });

/** The server puts today's terms at the top of every page. */
export const TermsProvider = ({ terms, aiOff, children }: Today & { children: ReactNode }) => <Current value={{ terms, aiOff }}>{children}</Current>;

export const useTerms = () => useContext(Current).terms;
export const useJobOn = (job: JobId) => !useContext(Current).aiOff.includes(job);
