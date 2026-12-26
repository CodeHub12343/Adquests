'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { usualRules, type Rules } from './rules';

const Today = createContext<Rules>(usualRules);

/** Who may join today, as staff have set it in the admin center. */
export const useSignUpRules = () => useContext(Today);

export const SignUpRules = ({ rules, children }: { rules: Rules; children: ReactNode }) => <Today value={rules}>{children}</Today>;
