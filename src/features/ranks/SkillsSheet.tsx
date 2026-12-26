'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Button } from '@/components/Button';
import { Pills } from '@/components/Pills';
import { Sheet } from '@/components/Sheet';
import { skills } from '@/data/skills';
import { addSkills } from '@/features/account/useMember';
import { color, rem } from '@/theme';

const Words = styled.div`
  margin: 6px 4px 16px;

  h2 { font-size: ${rem(27)}; font-weight: 700; line-height: 1.15; }
  p { margin-top: 8px; color: ${color.textSoft}; font-size: ${rem(16)}; line-height: 1.4; }
`;

function Contents({ onClose }: { onClose: () => void }) {
  const [chosen, setChosen] = useState<readonly string[]>([]);
  const count = chosen.length;
  return (
    <>
      <Words>
        <h2>What do you know well?</h2>
        <p>Pick any. A short quiz confirms each one, then it counts.</p>
      </Words>
      <Pills $chosen="dark" style={{ marginBottom: 22 }} role="group" aria-label="Skills">
        {skills.map((skill) => {
          const on = chosen.includes(skill);
          return (
            <button key={skill} type="button" aria-pressed={on} onClick={() => setChosen(on ? chosen.filter((s) => s !== skill) : [...chosen, skill])}>
              {skill}
            </button>
          );
        })}
      </Pills>
      <Button
        $tone={count ? 'white' : 'waiting'}
        $height={56}
        $size={18}
        aria-disabled={!count}
        onClick={async () => {
          if (count && (await addSkills(chosen))) onClose();
        }}
      >
        {count ? `Add ${count} ${count === 1 ? 'skill' : 'skills'}` : 'Pick at least one'}
      </Button>
    </>
  );
}

export function SkillsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} label="Add a skill">
      <Contents onClose={onClose} />
    </Sheet>
  );
}
