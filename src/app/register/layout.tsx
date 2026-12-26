import type { ReactNode } from 'react';
import { WhenReady } from '@/components/WhenReady';
import { Signed } from '@/features/account/Signed';
import { SignUpRules } from '@/features/signup/SignUpRules';
import { personHere, signUpRulesToday } from '@/server/here';

export default async function SignUpLayout({ children }: { children: ReactNode }) {
  const here = await personHere();
  const rules = await signUpRulesToday();
  return (
    <WhenReady>
      <SignUpRules rules={rules}>
        <Signed profile={here?.profile ?? null}>{children}</Signed>
      </SignUpRules>
    </WhenReady>
  );
}
