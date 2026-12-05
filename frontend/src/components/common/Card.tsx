import type { ReactNode } from 'react';

interface CardProps {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}

export function Card({ title, actions, children }: CardProps) {
  return (
    <div className="card shadow-sm border-0 mb-4">
      <div className="card-body p-4">
        {(title || actions) && (
          <div className="d-flex justify-content-between align-items-center mb-3">
            {title && <h5 className="card-title mb-0 fw-semibold">{title}</h5>}
            {actions}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
