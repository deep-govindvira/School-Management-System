import type { InputHTMLAttributes, ReactNode } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: ReactNode;
}

export function Input({ label, className = '', ...rest }: InputProps) {
  const controlClass = ['form-control', className].filter(Boolean).join(' ');
  if (!label) {
    return <input className={controlClass} {...rest} />;
  }
  return (
    <div>
      <label className="form-label fw-semibold small mb-1">{label}</label>
      <input className={controlClass} {...rest} />
    </div>
  );
}
