import type { ReactNode } from 'react';

interface BadgeProps {
  tone?: 'default' | 'green' | 'red' | 'amber' | 'blue';
  children: ReactNode;
}

export function Badge({ tone = 'default', children }: BadgeProps) {
  const toneClass = tone === 'default' ? '' : `badge-${tone}`;
  return <span className={`badge ${toneClass}`}>{children}</span>;
}
