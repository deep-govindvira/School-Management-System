import type { ReactNode } from 'react';

interface CardProps {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}

export function Card({ title, actions, children }: CardProps) {
  return (
    <div className="card shadow-sm mb-4">
      <div className="card-body p-3 p-md-4">
        {(title || actions) && (
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            {title && <h5 className="card-title mb-0 fw-semibold">{title}</h5>}
            {actions}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
