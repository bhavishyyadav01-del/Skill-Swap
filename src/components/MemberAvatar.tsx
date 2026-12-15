import { useState } from 'react';
import type { Member } from '../logic/store';

interface MemberAvatarProps {
  member: Member;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  sm: 'h-7 w-7 text-xs',
  md: 'h-9 w-9 text-xs',
  lg: 'h-11 w-11 text-sm',
};

export function MemberAvatar({ member, size = 'md' }: MemberAvatarProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !member.avatarUrl) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200 ${SIZE_CLASSES[size]}`}
        aria-hidden="true"
      >
        {member.initials}
      </span>
    );
  }

  return (
    <img
      src={member.avatarUrl}
      alt={member.name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`shrink-0 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700 ${SIZE_CLASSES[size]}`}
    />
  );
}
