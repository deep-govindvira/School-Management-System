import type { ReactNode } from 'react';

interface BadgeProps {
  tone?: 'default' | 'green' | 'red' | 'amber' | 'blue';
  children: ReactNode;
}

const TONE_MAP: Record<NonNullable<BadgeProps['tone']>, string> = {
  default: 'bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle',
  green: 'bg-success-subtle text-success-emphasis border border-success-subtle',
  red: 'bg-danger-subtle text-danger-emphasis border border-danger-subtle',
  amber: 'bg-warning-subtle text-warning-emphasis border border-warning-subtle',
  blue: 'bg-primary-subtle text-primary-emphasis border border-primary-subtle',
};

export function Badge({ tone = 'default', children }: BadgeProps) {
  return <span className={`badge rounded-pill ${TONE_MAP[tone]}`}>{children}</span>;
}
