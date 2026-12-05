import type { ReactNode } from 'react';

interface BadgeProps {
  tone?: 'default' | 'green' | 'red' | 'amber' | 'blue';
  children: ReactNode;
}

const TONE_MAP: Record<NonNullable<BadgeProps['tone']>, string> = {
  default: 'text-bg-secondary',
  green: 'text-bg-success',
  red: 'text-bg-danger',
  amber: 'text-bg-warning',
  blue: 'text-bg-primary',
};

export function Badge({ tone = 'default', children }: BadgeProps) {
  return <span className={`badge rounded-pill ${TONE_MAP[tone]}`}>{children}</span>;
}
